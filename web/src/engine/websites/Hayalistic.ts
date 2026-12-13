import { Tags } from '../Tags';
import icon from './Hayalistic.webp';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON } from '../platform/FetchProvider';

type APIManga = {
    slug: string;
    title: string;
};

type APIMangaDetails = {
    item: APIManga;
};

type APIMangas = {
    items: APIManga[];
    pagination: {
        pages: number;
    };
};

type APIChapters = {
    items: {
        number: number;
        displayNumber: string;
    }[];
};

type APIPages = {
    item: {
        pages: {
            imageUrl: string;
        }[];
    };
};

@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/`;

    public constructor() {
        super('hayalistic', 'Hayalistic', 'https://hayalistic.online', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Turkish);
    }

    public override get Icon() {
        return icon;
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/series/[^/]+$`).test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const { item: { slug, title } } = await FetchJSON<APIMangaDetails>(new Request(new URL(`./series/${url.split('/').at(-1)}`, this.apiURL)));
        return new Manga(this, provider, slug, title);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { items, pagination: { pages } } = await FetchJSON<APIMangas>(new Request(new URL(`./series?page=${page}&limit=48`, this.apiURL)));
                const mangas = items.map(({ slug, title }) => new Manga(this, provider, slug, title));
                page <= pages ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { items } = await FetchJSON<APIChapters>(new Request(new URL(`./series/${manga.Identifier}/chapters?page=${page}&limit=50&order=desc`, this.apiURL)));
                const chapters = items.map(({ number, displayNumber }) => new Chapter(this, manga, `${number}`, displayNumber));
                chapters.length > 0 ? yield* chapters : run = false;
            }
        }.call(this));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { item: { pages } } = await FetchJSON<APIPages>(new Request(new URL(`./series/${chapter.Parent.Identifier}/chapter/${chapter.Identifier}`, this.apiURL)));
        return pages.map(({ imageUrl }) => new Page(this, chapter, new URL(imageUrl, this.URI), { Referer: this.URI.href }));
    }
}