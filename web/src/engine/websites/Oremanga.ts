import { Tags } from '../Tags';
import icon from './Oremanga.webp';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON } from '../platform/FetchProvider';

type APIManga = {
    slug: string;
    titleTh: string;
    chapters: APIChapter[];
};

type APIChapter = {
    number: string;
};

type APIMangas = {
    items?: APIManga[];
};

type APIPages = {
    pages: {
        src: string;
    }[];
};

@Common.MangaCSS(/^{origin}\/manga\/[^/]+$/, 'span[aria-current="page"]', (el, uri) => ({
    id: uri.pathname.split('/').at(-1),
    title: el.textContent.trim()
}))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/v1/`;

    public constructor() {
        super('oremanga', 'Oremanga', 'https://www.oremanga.net', Tags.Media.Manga, Tags.Media.Manhua, Tags.Media.Manhwa, Tags.Language.Thai, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { items } = await FetchJSON<APIMangas>(new Request(new URL(`./series?page=${page}`, this.apiURL)));
                const mangas = (items?? []).map(({ slug, titleTh }) => new Manga(this, provider, slug, titleTh));
                mangas.length > 0 ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chapters } = await FetchJSON<APIManga>(new Request(new URL(`./series/${manga.Identifier}`, this.apiURL)));
        return chapters.map(({ number }) => new Chapter(this, manga, `${Number(number)}`, `Chapter ${Number(number) }`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { pages } = await FetchJSON<APIPages>(new Request(new URL(`./series/${chapter.Parent.Identifier}/chapters/${chapter.Identifier}`, this.apiURL)));
        return pages.map(({ src }) => new Page(this, chapter, new URL(src)));
    }
}