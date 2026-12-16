import { Tags } from '../Tags';
import icon from './Ikiru.webp';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import { FetchJSON, FetchWindowScript } from '../platform/FetchProvider';
import * as Common from './decorators/Common';

type APIResult<T> = {
    data: T;
};

type APIMangas = APIResult<APIManga[]>;

type APIManga = {
    title: string;
    slug: string;
    chapters: APIChapter[];
};

type APIMangaDetails = APIResult<APIManga>;

type APIChapter = {
    chapterNumber: number;
};

type APIPages = APIResult<{
    pages: {
        imageUrl: string;
    }[];
}>

@Common.MangaCSS(/^{origin}\/series\/[^/]+\/$/, 'section.detail div.detail-main h1', (h1, uri) => ({
    id: uri.pathname.split('/').filter(Boolean).at(-1),
    title: h1.textContent.trim()
}))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('ikiru', 'Ikiru', 'https://v1.ikiru.ws', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Indonesian, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    get APIURL() {
        return `${this.URI.origin}/api/v1/`;
    }

    public override async Initialize(): Promise<void> {
        this.URI.href = await FetchWindowScript(new Request(this.URI), 'window.location.origin');
        console.log(`Assigned URL '${this.URI}' to ${this.Title}`);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { data } = await FetchJSON<APIMangas>(new Request(new URL(`./series?page=${page}&limit=50`, this.APIURL)));
                const mangas = data.map(({ slug, title }) => new Manga(this, provider, slug, title));
                mangas.length > 0 ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { data: { chapters } } = await FetchJSON<APIMangaDetails>(new Request(new URL(`./series/${manga.Identifier}`, this.APIURL)));
        return chapters.map(({ chapterNumber }) => new Chapter(this, manga, `${chapterNumber}`, `Chapter ${chapterNumber}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { data: { pages } } = await FetchJSON<APIPages>(new Request(new URL(`./series/${chapter.Parent.Identifier}/chapters/${chapter.Identifier}`, this.APIURL)));
        return pages.map(({ imageUrl }) => new Page(this, chapter, new URL(imageUrl, this.URI)));
    }
}
