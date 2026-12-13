import { Tags } from '../Tags';
import icon from './Okuscans.webp';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { Fetch, FetchJSON } from '../platform/FetchProvider';
import type { Priority } from '../taskpool/DeferredTask';
import { GetBytesFromURLBase64, GetBytesFromUTF8, GetURLBase64FromBytes } from '../BufferEncoder';
import DeScramble from '../transformers/ImageDescrambler';
import { FisherYates, LCG } from '../Random';

type APIResult<T> = {
    data: T;
};

type APIMangas = APIResult<{
    slug: string;
    title: string;
}[]>;

type APIChapter = {
    chapterNumber: number;
    pages?: string[];
    pageDimensions?: {
        width: number;
        height: number;
    }[];
};

type APIChapters = APIResult<APIChapter[]>;

type DRMParameters = {
    contentAad: string;
    originalType: string;
    salt: string;
    serverPublicKey: string;
    wrappedKey: string;
    wrapAad: string;
    wrapIv: string;
};

class DRMprovider {
    private CURVE_NAME = 'P-256';
    private ecKeyPair: Promise<CryptoKeyPair>;
    private clientPublicKeyBytes: Promise<Uint8Array<ArrayBuffer>>;

    constructor() {
        this.ecKeyPair = crypto.subtle.generateKey({ name: 'ECDH', namedCurve: this.CURVE_NAME, }, true, ['deriveBits']);
        this.clientPublicKeyBytes = this.ecKeyPair.then(async (keyPair) => {
            return new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
        });
    }

    public async GetPublicKeyMaterial() {
        const digest = await crypto.subtle.digest('SHA-256', await this.clientPublicKeyBytes); // HashBytes('SHA-256', await this.clientPublicKeyBytes);
        return {
            publicKey: GetURLBase64FromBytes(await this.clientPublicKeyBytes),
            cacheKey: GetURLBase64FromBytes(new Uint8Array(digest)).slice(0, 22)
        };
    }

    public async DecryptPage(response: Response): Promise<Blob> {
        const parameters: DRMParameters = {
            serverPublicKey: response.headers.get('x-duck-server-key'),
            salt: response.headers.get('x-duck-key-salt'),
            wrapIv: response.headers.get('x-duck-key-iv'),
            wrappedKey: response.headers.get('x-duck-wrapped-key'),
            wrapAad: response.headers.get('x-duck-wrap-aad'),
            contentAad: response.headers.get('x-duck-content-aad'),
            originalType: response.headers.get('x-duck-original-type')
        };

        const encrypted = new Uint8Array(await response.arrayBuffer());
        const keyPair = await this.ecKeyPair;

        const serverPublicKey = await crypto.subtle.importKey('raw', GetBytesFromURLBase64(parameters.serverPublicKey), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
        const sharedSecret = await crypto.subtle.deriveBits({ name: 'ECDH', public: serverPublicKey }, keyPair.privateKey, 256);
        const hkdfKey = await crypto.subtle.importKey('raw', sharedSecret, 'HKDF', false, ['deriveKey']);
        const wrappingKey = await crypto.subtle.deriveKey(
            { name: 'HKDF', hash: 'SHA-256', salt: GetBytesFromURLBase64(parameters.salt), info: GetBytesFromUTF8('duck-reader-wrap-v1') },
            hkdfKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
        );
        const rawPageKey = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: GetBytesFromURLBase64(parameters.wrapIv), additionalData: GetBytesFromURLBase64(parameters.wrapAad), tagLength: 128 },
            wrappingKey, GetBytesFromURLBase64(parameters.wrappedKey)
        );
        const pageKey = await crypto.subtle.importKey('raw', rawPageKey, { name: 'AES-GCM' }, false, ['decrypt']);
        const plaintext = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: encrypted.slice(4, 16),
                additionalData: GetBytesFromURLBase64(parameters.contentAad),
                tagLength: 128
            },
            pageKey,
            new Uint8Array(encrypted).slice(16)
        );
        return Common.GetTypedData(plaintext);
    }
}

@Common.MangaCSS(/^{origin}\/seri\/[^/]+$/, 'meta[property="og:image:alt"]', (el, uri) => ({
    id: uri.pathname.split('/').at(-1),
    title: el.getAttribute('content').trim()
}))
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/`;
    #drm = new DRMprovider();

    public constructor() {
        super('okuscans', 'Okuscans', 'https://okuscans.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Turkish, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { data } = await FetchJSON<APIMangas>(new Request(new URL(`./series?limit=200&page=${page}`, this.apiURL)));
                const mangas = data.map(({ slug, title }) => new Manga(this, provider, slug, title));
                mangas.length > 0 ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { data } = await FetchJSON<APIChapters>(new Request(new URL(`./chapters?series=${manga.Identifier}&limit=9999`, this.apiURL), {
            headers: {
                Referer: this.URI.href
            }
        }));
        return data.map(({ chapterNumber }) => new Chapter(this, manga, `${chapterNumber}`, `Chapter ${chapterNumber}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { data: [{ pages }] } = await FetchJSON<APIChapters>(new Request(new URL(`./chapters?series=${chapter.Parent.Identifier}&chapter=${chapter.Identifier}&includepages=true&limit=1`, this.apiURL), {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                Referer: this.URI.href,
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-origin'
            }
        }));
        return pages.map(page => new Page(this, chapter, new URL(page, this.URI)));
    }

    public override async FetchImage(page: Page, priority: Priority, signal: AbortSignal): Promise<Blob> {
        const { publicKey, cacheKey } = await this.#drm.GetPublicKeyMaterial();
        const chapterURL = new URL(`/seri/${page.Parent.Parent.Identifier}/bolum/${page.Parent.Identifier}`, this.URI);

        if (page.Link.searchParams.get('k')) page.Link.searchParams.set('cv', '4');
        page.Link.searchParams.set('rk', cacheKey);

        const response = await this.imageTaskPool.Add(async () => {
            return await Fetch(new Request(page.Link, {
                credentials: 'same-origin',
                headers: {
                    Referer: chapterURL.href,
                    Accept: 'image/webp,image/*;q=0.8',
                    'Sec-Fetch-Dest': 'empty',
                    'Sec-Fetch-Mode': 'cors',
                    'Sec-Fetch-Site': 'same-origin',
                    'X-Duck-Reader-Crypto': '1',
                    'X-Duck-Reader-Key': publicKey,
                    'X-Duck-Scramble-Version': '4',
                },
            }));
        }, priority, signal);

        if (response.headers.get('content-type').startsWith('image/')) return response.blob();
        const blob = await this.#drm.DecryptPage(response);

        const key = page.Link.searchParams.get('k');
        return !key ? blob : DeScramble(blob, async (image, ctx) => {

            const width = image.width;
            const height = image.height;

            const hash = [...key].reduce((hash, char) => char.charCodeAt(0) + ((hash << 5) - hash), 0);
            const sliceCount = 8 + Math.abs(hash) % 11;
            const baseSliceHeight = Math.floor(height / sliceCount);

            const seed = Math.abs(hash) % 233280;
            const Shuffle = (seed: number, count: number) => FisherYates
                .WithModuloDerivation(LCG(seed, 9301, 49297, 233280))
                .Shuffle(...new Array(count).keys());
            const shuffledIndices = Shuffle(seed, sliceCount);

            // Calculate individual slice heights
            const sliceHeights = Array.from(
                { length: sliceCount },
                (_, i) => i === sliceCount - 1 ? height - i * baseSliceHeight : baseSliceHeight
            );

            const positions = [];
            let currentY = 0;
            for (let i = 0; i < sliceCount; i++) {
                positions.push(currentY);
                currentY += sliceHeights[shuffledIndices[i]];
            }

            const reorderedPositions = Array(sliceCount);
            for (let i = 0; i < sliceCount; i++) {
                reorderedPositions[shuffledIndices[i]] = positions[i];
            }

            ctx.imageSmoothingEnabled = true;
            for (let i = 0; i < sliceCount; i++) {
                const sHeight = sliceHeights[i];
                const sY = reorderedPositions[i];
                const destY = i * baseSliceHeight;
                ctx.drawImage(image, 0, sY, width, sHeight, 0, destY, width, sHeight);
            }
        });
    }
}