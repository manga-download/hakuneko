import { Tags } from '../Tags';
import icon from './GoodToon.webp';
import { DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Madara from './decorators/WordPressMadara';
import * as Common from './decorators/Common';
import { FetchWindowScript } from '../platform/FetchProvider';

@Madara.MangaCSS(/^{origin}\/manga\/[^/]+\/$/, 'ol.breadcrumb li:last-of-type')
@Common.MangasMultiPageCSS<HTMLAnchorElement>('a.card', Common.PatternLinkGenerator('?mcat=all&pg={page}'), 0, anchor => ({
    id: JSON.stringify({ post: anchor.pathname.match(/gt-(\d+)/).at(1), slug: anchor.pathname }),
    title: anchor.querySelector('div.subject').textContent.trim()
}))
@Madara.ChaptersSinglePageAJAXv2(undefined, Common.AnchorInfoExtractor(false, 'span'))
@Madara.PagesSinglePageCSS('img.wp-manga-chapter-img')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('goodtoon', 'GoodToon', 'https://www.goodtoon015.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Source.Aggregator, Tags.Language.Korean);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        this.URI.href = await FetchWindowScript(new Request(this.URI), 'window.location.origin');
        console.log(`Assigned URL '${this.URI}' to ${this.Title}`);
    }
}