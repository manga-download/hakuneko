import { GetHexFromBytes } from '../../BufferEncoder';
import { HashUTF8 } from '../../Crypto';
import { FetchJSON } from '../../platform/FetchProvider';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../../providers/MangaPlugin';
import * as Common from '../decorators/Common';
import DeScramble from '../../transformers/ImageDescrambler';
import { XorShift32, type IntegerPRNG } from '../../Random';
import type { Priority } from '../../taskpool/DeferredTask';

/**
 * Configuration for the API endpoints and headers used for DRM.
 * baseURL: The base URL of the website (e.g., https://pocket.shonenmagazine.com). Can be used to fetch the user ID if needed.
 * apiURL: The URL of the API endpoint (e.g., https://api.pocket.shonenmagazine.com/).
 * viewerURL: base url used for the viewer api call (used instead of apiURL in case it exists)
 * additionalParams: Additional parameters to include in the API requests. Either in URL query (GET) or in the request body (POST).
 * hashHeader: The name of the header used for the hash signature and the seed value used to compute the hash.
 * additionalHeaders: Additional headers to include in the API requests.
 * userIdEndpoints : List of endpoints that require a userID in headers (a dummy one or the real one if user is logged)
 * userIdHeaderName : The name of the header used to include the user ID in the API requests.
 */
type APIConfig = {
    baseURL: string;
    apiURL: string;
    viewerURL: string;
    additionalParams: Record<string, string> | undefined;
    hashHeader: { name: string; seed: string };
    additionalHeaders: Record<string, string>;
    userIdEndpoints: string[] | undefined;
    userIdHeaderName: string | undefined;
};

type APIManga = {
    title_list: [{
        title_id: number;
        title_name: string;
        episode_id_list: number[];
    }];
};

type APIChapters = {
    episode_list: {
        episode_id: number;
        episode_name: string;
    }[];
};

type APIPages = {
    scramble_seed?: number | string;
    scramble_ver?: number;
    page_list: string[];
};

type PageParameters = {
    Seed: number;
    Version: number;
};
class PRNG {
    #random: IntegerPRNG;
    #gridSize: number;

    constructor(gridSize: number, seed: number) {
        this.#gridSize = gridSize;
        this.#random = XorShift32(seed);
    }

    #Shuffle(array: number[]): number[] {
        // The site's permutation sorts random keys; Fisher-Yates would produce a different mapping.
        return array
            .map((value) => [this.#random.next().value, value] as const)
            .sort((a, b) => +(a[0] > b[0]) - +(b[0] > a[0]))
            .map(([, value]) => value);
    }

    GenerateScrambleMapping() {
        const shuffled = this.#Shuffle(Array.from({ length: this.#gridSize * this.#gridSize }, (_, i) => i));
        return shuffled.map((sourceIndex, destIndex) => ({
            source: {
                x: sourceIndex % this.#gridSize,
                y: sourceIndex / this.#gridSize | 0,
            },
            dest: {
                x: destIndex % this.#gridSize,
                y: destIndex / this.#gridSize | 0,
            },
        }));
    }
}
class DRMProvider {

    readonly #api: APIConfig;
    private userId: number | null = null;

    constructor(config: APIConfig) {
        this.#api = config;
    }

    public async FetchAPI<T extends JSONElement>(endpoint: string, parameters: Record<string, string> = {}, init: RequestInit = { method: 'GET' }, secureUrl: boolean = false): Promise<T> {
        return FetchJSON<T>(await this.#CreateRequest(endpoint, init, parameters, secureUrl));
    }

    async #CreateRequest(endpoint: string, init: RequestInit, parameters: Record<string, string>, secureUrl: boolean) {
        const payload = new URLSearchParams(parameters);
        const uri = new URL(endpoint, secureUrl && this.#api.viewerURL ? this.#api.viewerURL : this.#api.apiURL);

        //build the payload, it will be used as BODY or as SEARCH depending on the method
        Object.entries(this.#api.additionalParams ?? {}).forEach(([name, value]) => payload.set(name, value));

        if (init.method === 'POST') {
            init.body = payload.toString();
            init.headers = {
                'Content-Type': 'application/x-www-form-urlencoded'
            };
        } else {
            uri.search = payload.toString();
        }

        //build the request and add the additional headers
        const request = new Request(uri, init);
        Object.entries(this.#api.additionalHeaders ?? {}).forEach(([name, value]) => request.headers.set(name, value));

        //add the signature header (from the payload)
        request.headers.set(this.#api.hashHeader.name, await this.#ComputeHash(payload, this.#api.hashHeader.seed));

        //if needed add user id header. its NOT part of the signature
        if (this.#api.userIdEndpoints?.includes(endpoint.replace(/^\./, '')) && this.#api.userIdHeaderName) {
            request.headers.set(this.#api.userIdHeaderName, (await this.GetUserID()).toString());
        }

        return request;
    }

    async #ComputeHash(parameters: URLSearchParams, seed: string): Promise<string> {
        parameters.sort();
        const parameterHashes = await Promise.all([...parameters.entries()].map(async ([key, value]) => await this.#HashKeyValue(key, value)));
        const aggregateHash = await this.#ComputeSHA(parameterHashes.join(','), 'SHA-256');
        return this.#ComputeSHA(aggregateHash + seed, 'SHA-512');
    }

    async #HashKeyValue(key: string, value: string): Promise<string> {
        return `${await this.#ComputeSHA(key, 'SHA-256')}_${await this.#ComputeSHA(value, 'SHA-512')}`;
    }

    async #ComputeSHA(text: string, algorithm: 'SHA-256' | 'SHA-512'): Promise<string> {
        return GetHexFromBytes(await HashUTF8(algorithm, text));
    }

    // Used by ShonenMagazine, unused for CiaoPlus. Can be overridden by derived classes if needed.
    public async GetUserID(): Promise<number> {
        if (this.userId != null && this.userId !== undefined) return this.userId;
        try {
            const { account: { user_id } } = await this.FetchAPI<{ account: { user_id: number } }>('./account');
            this.userId = user_id;
        } catch {
            this.userId = 0;
        }
        return this.userId;
    }
}

@Common.MangasNotSupported()
export class KodanshaBase extends DecoratableMangaScraper {
    private drm: DRMProvider;
    private alphabets = new Map<number, string>();

    public InitDRM(config: APIConfig) {
        this.drm = new DRMProvider(config);
        return this;
    }

    /**
     * Set the charsets used to transform scrambling seed string into a number if needed
     */
    public WithAlphabet(index : number, alphabet: string) {
        this.alphabets.set(index, alphabet);
        return this;
    }

    /*
    public override ValidateMangaURL(_url: string): boolean {
        throw new Error('Method not implemented.');
    }*/

    /**
     * Extract manga id from URL (to get chapters). This should be overrided by the derived class if the URL structure is different.
     */
    protected MangaIdFromURL(url: string): string {
        return new URL(url).pathname.split('/').at(2);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const { title_list: [{ title_id, title_name }] } = await this.FetchMangaInfo(this.MangaIdFromURL(url));
        return new Manga(this, provider, `${title_id}`, title_name.trim());
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { title_list: [{ episode_id_list }] } = await this.FetchMangaInfo(manga.Identifier);
        const chapters: Chapter[] = [];
        while (episode_id_list.length > 0) {
            const { episode_list } = await this.drm.FetchAPI<APIChapters>(`./episode/list`, {
                episode_id_list: episode_id_list.splice(0, 50).join(','),
            }, { method: 'POST' });
            chapters.push(...episode_list.map(({ episode_id: id, episode_name: name }) => new Chapter(this, manga, `${id}`, name.trim())));
        };
        return chapters.reverse();
    }

    public override async FetchPages(chapter: Chapter): Promise<Page<PageParameters>[]> {
        const { page_list, scramble_ver, scramble_seed } = await this.drm.FetchAPI<APIPages>('./web/episode/viewer', {
            episode_id: chapter.Identifier,
        }, undefined, true);
        // ShonenMagazine uses the same scrambling algorithm as CiaoPlus v2, but reports scramble_version as 1.
        // Set version to -1 here to force the correct descrambling function.

        // ShonenMagazine also use a string as seed, so we need to compute the correct seed (as a number)
        const mangaID = parseInt(chapter.Parent.Identifier, 10);
        const chapterID = parseInt(chapter.Identifier, 10);

        const seed = typeof scramble_seed === 'string' ? this.ComputeSeedFromString(scramble_seed, mangaID, chapterID) : scramble_seed ?? 1;
        return page_list.map(page => new Page<PageParameters>(this, chapter, new URL(page), { Seed: seed, Version: scramble_ver ?? -1 }));
    }

    public override async FetchImage(page: Page<PageParameters>, priority: Priority, signal: AbortSignal): Promise<Blob> {
        const blob = await Common.FetchImageAjax.call(this, page, priority, signal);

        const { Seed, Version } = page.Parameters;
        const numColumns = 4;
        const scaleFactor = 8;

        return DeScramble(blob, async (image, ctx) => {
            ctx.drawImage(image, 0, 0);
            const blockDimension = Version === 1 ? this.ComputeLCMBlockDimensions(image.width, image.height, numColumns, scaleFactor) : this.ComputeGridBlockDimensions(image.width, image.height, numColumns, scaleFactor);
            for (const piece of new PRNG(numColumns, Seed).GenerateScrambleMapping()) {
                ctx.drawImage(
                    image,
                    piece.source.x * blockDimension.width,
                    piece.source.y * blockDimension.height,
                    blockDimension.width, blockDimension.height,
                    piece.dest.x * blockDimension.width,
                    piece.dest.y * blockDimension.height,
                    blockDimension.width, blockDimension.height
                );
            }
        });
    }

    private async FetchMangaInfo(mangaID: string): Promise<APIManga> {
        return this.drm.FetchAPI<APIManga>('./title/list', {
            title_id_list: parseInt(mangaID, 10).toString()
        });
    }

    private ComputeSeedFromString(seed: string, titleId: number, episodeId: number): number {
        const alphabet = this.alphabets.get(titleId % 2);
        let parsedInt = 0n;
        for (const char of seed) {
            const index = alphabet.indexOf(char);
            if (index !== -1) {
                parsedInt = parsedInt * 10n + BigInt(index);
            } else {
                break;
            }
        }
        const parsedUInt32 = Number(parsedInt & 0xFFFFFFFFn);
        const combined = (titleId >>> 0) + (episodeId >>> 0);
        return (parsedUInt32 ^ combined) >>> 0;
    };

    private ComputeLCMBlockDimensions(width: number, height: number, gridSize: number, scaleFactor: number) {
        if (width < gridSize || height < gridSize) {
            return null;
        }
        const s = this.GetLeastCommonMultiple(gridSize, scaleFactor);
        if (width > s && height > s) {
            width = Math.floor(width / s) * s;
            height = Math.floor(height / s) * s;
        }
        return {
            width: Math.floor(width / gridSize),
            height: Math.floor(height / gridSize),
        };
    };

    private ComputeGridBlockDimensions(width: number, height: number, gridSize: number, scaleFactor: number) {
        if (width < gridSize * scaleFactor || height < gridSize * scaleFactor) {
            return null;
        }
        const s = Math.floor(width / scaleFactor);
        const r = Math.floor(height / scaleFactor);
        const i = Math.floor(s / gridSize);
        const c = Math.floor(r / gridSize);
        return {
            width: i * scaleFactor,
            height: c * scaleFactor
        };
    };

    private GetLeastCommonMultiple(a: number, b: number): number {
        const gcd = (first: number, second: number): number => {
            return second === 0 ? first : gcd(second, first % second);
        };
        return a * b / gcd(a, b);
    }
}