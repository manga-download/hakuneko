import { Tags } from '../Tags';
import icon from './TheBullyProject.webp';
import { Chapter, DecoratableMangaScraper, type Manga, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchNextJS } from '../platform/FetchProvider';

type HydratedChapters = {
    episodes: {
        label: string;
        href: string;
    }[];
};

type HydratedPages = {
    images: string[];
};

@Common.MangaCSS(/^{origin}\/[^/]+$/, 'nav.crumbs ol li:last-of-type')
@Common.MangasMultiPageCSS('article h3.card__title a', Common.PatternLinkGenerator('/genres/all/{page}'))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('thebullyproject', 'The Bully Project', 'https://bully-manga.com', Tags.Media.Manhua, Tags.Media.Manga, Tags.Media.Manhwa, Tags.Language.Indonesian, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { episodes } = await FetchNextJS<HydratedChapters>(new Request(new URL(manga.Identifier, this.URI)), data => 'episodes' in data);
        return episodes.reverse().map(({ label, href }) => new Chapter(this, manga, href, `ตอนที่ ${label.trim()}`));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { images } = await FetchNextJS<HydratedPages>(new Request(new URL(chapter.Identifier, this.URI)), data => 'images' in data);
        return images.map(image => new Page(this, chapter, new URL(image, this.URI)));
    }
}