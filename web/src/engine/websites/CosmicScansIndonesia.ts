import { Tags } from '../Tags';
import icon from './CosmicScansIndonesia.webp';
import { XOR } from '../Crypto';
import { GetBytesFromHex, GetBytesFromUTF8, GetURLBase64FromBytes } from '../BufferEncoder';
import { AddAntiScrapingDetection, FetchRedirection } from '../platform/AntiScrapingDetection';
import { FetchJSON, FetchWindowScript } from '../platform/FetchProvider';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

type APIResult<T> = {
    data: T;
};

type APIManga = APIResult<{
    slug: string;
    title: string;
}>;

type APIMangas = APIResult<APIManga['data'][]> & {
    cursor: {
        nextCursor: string;
    };
};

type APIChapters = APIResult<{
    chapters: {
        slug: string;
        chapterNum: string;
    }[];
}>;

type APIPages = APIResult<{
    pageCount: number;
}>;

type APISession = APIResult<{
    sessionId: string;
    axisKeys: string[];
}>;

const cfTurnstileTokenName = crypto.randomUUID();

AddAntiScrapingDetection(async invoke => invoke(`
    new Promise((resolve, reject) => {
        document.head.innerHTML = '';
        const cfToken = window.localStorage.getItem('${cfTurnstileTokenName}');
        // TODO: Handle 300 seconds token expiration ...
        if(cfToken) {
            //document.body.innerHTML = cfToken;
            //window.localStorage.removeItem('${cfTurnstileTokenName}');
            return resolve(${FetchRedirection.None});
        }
        document.body.innerHTML = '<div id="cf-turnstile" style="display: grid; height: 100vh; place-items: center;"></div>';
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onerror = reject;
        script.onload = () => window.turnstile.render('#cf-turnstile', {
            'sitekey': '0x4AAAAAAFrnsF7VWVgNrK9k',
            'callback': token => {
                window.localStorage.setItem('${cfTurnstileTokenName}', token);
                resolve(${FetchRedirection.Automatic});
                setTimeout(() => window.location.reload(), 500);
            },
            'before-interactive-callback': () => resolve(${FetchRedirection.Interactive}),
        });
        document.head.appendChild(script);
    });
`), /^https:\/\/\d+\.cosmicscans\.to\/chapter\//);

@Common.ImageAjax(true)
export default class extends DecoratableMangaScraper {

    private readonly apiURL = 'https://cdncid.csmcscns.id/v1/';

    public constructor() {
        super('cosmicscansid', 'Cosmic Scans Indonesia', 'https://04.cosmicscans.to', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Indonesian, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        this.URI.href = await FetchWindowScript(new Request(this.URI), 'window.location.origin');
        console.log(`Assigned URL '${this.URI}' to ${this.Title}`);
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe('^https://\\d+.cosmicscans.to/series/[^/]+/$').test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const { data: { title, slug } } = await FetchJSON<APIManga>(new Request(new URL(`./manga/mangaDetail/${url.split('/').filter(Boolean).at(-1)}`, this.apiURL)));
        return new Manga(this, provider, slug, title);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            let cursor: string;
            for (let run = true; run;) {
                const { data, cursor: { nextCursor } } = await FetchJSON<APIMangas>(new Request(new URL(`./manga/allComics?limit=100&after=${cursor}`, this.apiURL)));
                const mangas = data.map(({ slug, title }) => new Manga(this, provider, `${slug}`, title));
                nextCursor ? cursor = nextCursor : run = false;
                yield* mangas;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { data: { chapters } } = await FetchJSON<APIChapters>(new Request(new URL(`./manga/mangaDetail/${manga.Identifier}`, this.apiURL)));
        return chapters.map(({ slug, chapterNum }) => new Chapter(this, manga, slug, `Chapter ${chapterNum}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const chapterUrl = new URL(`/chapter/${chapter.Identifier}`, this.URI);
        const token = await FetchWindowScript(new Request(chapterUrl), `window.localStorage.getItem('${cfTurnstileTokenName}')`);

        const { data: { sessionId, axisKeys } } = await FetchJSON<APISession>(new Request(new URL(`./manga/img/session`, this.apiURL), {
            method: 'POST',
            headers: {
                'Referer': this.URI.href,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                chapter_slug: chapter.Identifier,
                turnstile_token: token,
                /* TODO: Extract Value */ dev: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEUJ8xVUAl5Wa6k6SGD1WTMlkQeKuqHhljUEQGUdPo-BCxL7lB13opRsS9sOwh9lecdmOjDRzaV-yNHZHAEhX5kw',
                /* TODO: Extract Value */ pub: 'BL_icRd9dLMMihFSIAYSOFOJVAW3rptp1u9RSaqKICyg7zxr6pSyMA0A3etNsbwMKVxQQBOAOIPk1qQv3zm7aYE',
            }),
        }));

        const [signatureKeyData, contentKey] = axisKeys.map(GetBytesFromHex);
        const { data: { pageCount } } = await FetchJSON<APIPages>(new Request(new URL(`./manga/readingPage/${chapter.Identifier}`, this.apiURL)));

        return await Promise.all(Array.from({ length: pageCount }, async (_, pageIndex) => {
            const pageID = `${chapter.Identifier}:${pageIndex}:${Date.now()}`;
            const securePageID = await this.#EncryptAndSign(pageID, contentKey, signatureKeyData);
            return new Page(this, chapter, new URL(`./manga/img/r/${sessionId}.${securePageID}`, this.apiURL), { Referer: this.URI.href });
        }));
    }

    async #EncryptAndSign(content: string, contentKey: Uint8Array, signatureKeyData: BufferSource): Promise<string> {
        const data = XOR(GetBytesFromUTF8(content), contentKey);
        const key = await crypto.subtle.importKey('raw', signatureKeyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, data));
        return `${GetURLBase64FromBytes(signature)}.${GetURLBase64FromBytes(data)}`;
    }
}