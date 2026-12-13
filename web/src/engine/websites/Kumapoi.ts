import { Tags } from '../Tags';
import icon from './Kumapoi.webp';
import { Chapter, DecoratableMangaScraper, Manga, Page, type MangaPlugin } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON } from '../platform/FetchProvider';

type APIManga = {
    slug: string;
    title: string;
};

type APIMangas = {
    items: APIManga[];
    totalPages: number;
};

type APIMangaDetails = {
    series: APIManga;
    chapters: {
        chapter_number: string;
    }[];
};

type APIPages = {
    chapter: {
        images: string[];
    };
};

@Common.ImageAjax(true)
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/`;

    public constructor() {
        super('kombatch', 'Kumapoi', 'https://kumapoi.cc', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Indonesian, Tags.Rating.Pornographic, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/manga/[^/]+$`).test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const { series: { slug, title } } = await FetchJSON<APIMangaDetails>(new Request(new URL(`./series/${url.split('/').at(-1)}`, this.apiURL)));
        return new Manga(this, provider, slug, title);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { items, totalPages } = await FetchJSON<APIMangas>(new Request(new URL(`./latest?page=${page}&limit=48`, this.apiURL)));
                const mangas = items.map(({ slug, title }) => new Manga(this, provider, slug, title));
                page <= totalPages ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chapters } = await FetchJSON<APIMangaDetails>(new Request(new URL(`./series/${manga.Identifier}`, this.apiURL)));
        return chapters.map(({ chapter_number: number }) => new Chapter(this, manga, number, `Chapter ${number}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { chapter: { images } } = await FetchJSON<APIPages>(new Request(new URL(`./read/${chapter.Parent.Identifier}/${chapter.Identifier}`, this.apiURL)));
        return images.map(image => new Page(this, chapter, new URL(image, this.URI)));
    }
}