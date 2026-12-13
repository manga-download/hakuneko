import { Tags } from '../Tags';
import icon from './ACGN.webp';
import { Chapter, DecoratableMangaScraper, Page, type Manga } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchNextJS } from '../platform/FetchProvider';

type HydratedChapters = {
    chapters: HydraterChapter[];
};

type HydraterChapter = {
    slug: string;
    number: number;
    pages?: string[];
}

@Common.MangaCSS<HTMLAnchorElement>(/^{origin}\/manga\/[^/]+$/, 'title', (title, uri) => ({
    id: uri.pathname,
    title: title.textContent.split('·').at(0).trim()
}))
@Common.MangasSinglePageCSS('/browse', 'a[href*="/manga/"]:not([title]).text-white')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('eshadow', 'EShadow', 'https://shadowss.net', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Arabic, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chapters } = await FetchNextJS<HydratedChapters>(new Request(new URL(manga.Identifier, this.URI)), data => 'chapters' in data && Array.isArray(data.chapters));
        return chapters.map(({ slug, number }) => new Chapter(this, manga, slug, `Chapter ${number}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { pages } = await FetchNextJS<HydraterChapter>(new Request(new URL(`${chapter.Parent.Identifier.replace('/manga/', '/read/')}/${chapter.Identifier}`, this.URI)), data => 'pages' in data && 'slug' in data && data['slug'] === chapter.Identifier);
        return pages.map(imageUrl => new Page(this, chapter, new URL(imageUrl, this.URI)));
    }
}