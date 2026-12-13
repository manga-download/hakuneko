import { Tags } from '../Tags';
import icon from './Padlizsanfansub.webp';
import { DecoratableMangaScraper, Chapter, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON } from '../platform/FetchProvider';

type APIManga = {
    title: string;
    slug: string;
};

type APIChapters = {
    chapters: {
        folder: string;
        title: string;
    }[];
};

type APIPages = {
    pages: string[];
    library: string;
};

@Common.MangaCSS(/^{origin}\/chapters\.html\?slug=[^/]+$/, 'meta[property="og:title"]', (element, uri) => ({
    id: uri.searchParams.get('slug'),
    title: element.getAttribute('content').replace('magyarul', '').trim()
}))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/`;

    public constructor() {
        super('padlizsanfansub', 'Padlizsanfansub', 'https://padlizsanfansub.hu', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Hungarian, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        const mangasList: Manga[] = [];
        for (const adult of [0, 1]) {
            const mangasData = await FetchJSON<APIManga[]>(new Request(new URL(`./manga?adult=${adult}`, this.apiURL)));
            const mangas = mangasData.map(({ title, slug }) => new Manga(this, provider, slug, title));
            mangasList.push(...mangas);
        }
        return mangasList.distinct();
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chapters } = await FetchJSON<APIChapters>(new Request(new URL(`./chapters/${manga.Identifier}`, this.apiURL)));
        return chapters.reverse().map(({ folder, title }) => new Chapter(this, manga, folder, title));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { pages, library } = await FetchJSON<APIPages>(new Request(new URL(`./pages/${chapter.Parent.Identifier}/${chapter.Identifier}`, this.apiURL)));
        return pages.map(page => new Page(this, chapter, new URL(`./image/${library}/${chapter.Parent.Identifier}/${chapter.Identifier}/${page}`, this.apiURL)));
    }
}