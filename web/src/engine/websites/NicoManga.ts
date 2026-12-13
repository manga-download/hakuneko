import { Tags } from '../Tags';
import icon from './NicoManga.webp';
import { FetchJSON, FetchNextJS, FetchWindowScript } from '../platform/FetchProvider';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { CleanTitle } from './templates/FlatManga';
import { GetBytesFromUTF8, GetUTF8FromBytes } from '../BufferEncoder';

function ClipBoardExtractor(element: HTMLElement, uri: URL) {
    return {
        id: uri.pathname,
        title: CleanTitle(element.textContent.split('-').slice(0, -1).join('-').trim())
    };
}

type JSONMangas = {
    n: string;
    ur: string;
}[];

type ChaoticAnswer = {
    chaotic_payload: string;
    items?: string | JSONMangas;
};

type JSONChapters = {
    chapters_list: {
        chapter: string;
        ur: string;
    }[];
};

type JSONPages = {
    images: string[];
};

@Common.MangaCSS(/^{origin}\/manga\d+\/[^/]+\.html$/, 'title', ClipBoardExtractor)
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('nicomanga', 'NicoManga', 'https://nicomanga.com', Tags.Language.Japanese, Tags.Media.Manga, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override Initialize(): Promise<void> {
        return FetchWindowScript(new Request(this.URI), `window.cookieStore.set('unlock_chapter_guest', '1')`);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        //get number of pages
        const { last_page } = await FetchNextJS<{ last_page: number }>(new Request(new URL('/manga-list.html', this.URI)), data => 'last_page' in data);

        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1; page <= last_page; page++) {
                const { items } = await this.FetchChaotic<ChaoticAnswer>(`/manga-list.html?p=${page}`);
                const data = typeof items === 'string' ? this.DecryptPayload<JSONMangas>(items, 'NicoManga') : items;
                const mangas = data.map(({ ur, n }) => new Manga(this, provider, new URL(ur, this.URI).pathname, CleanTitle(n)));
                yield* mangas;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chaotic_payload } = await this.FetchChaotic<ChaoticAnswer>(manga.Identifier);
        const { chapters_list } = this.DecryptPayload<JSONChapters>(chaotic_payload, 'NicoMangaX2');
        return chapters_list.map(({ chapter, ur }) => new Chapter(this, manga, new URL(ur, this.URI).pathname, `Chapter ${chapter}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { chaotic_payload } = await this.FetchChaotic<ChaoticAnswer>(chapter.Identifier);
        const { images } = this.DecryptPayload<JSONPages>(chaotic_payload, 'NicoMangaX2');
        return images.map(image => new Page(this, chapter, new URL(image, this.URI)));
    }

    private async FetchChaotic<T extends JSONElement>(endpoint: string): Promise<T> {
        const { payloadKey } = await FetchNextJS<{ payloadKey: string }>(new Request(new URL(endpoint, this.URI)), data => 'payloadKey' in data);
        return FetchJSON<T>(new Request(new URL(`./ad-frame/data?k=${payloadKey}`, this.URI)));
    }

    private DecryptPayload<T extends JSONElement>(message: string, key: string): T {
        let result = null;
        try {
            const keybytes = GetBytesFromUTF8(key);
            const decrypted = message.split('').map((char, index) => {
                return (char.codePointAt(0) || 0 - 19968) ^ keybytes[index % keybytes.length];
            });

            result = JSON.parse(GetUTF8FromBytes(new Uint8Array(decrypted)));
        } catch { }
        return result;
    }
}