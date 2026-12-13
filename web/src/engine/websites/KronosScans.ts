import { Tags } from '../Tags';
import icon from './KronosScans.webp';
import { DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

@Common.MangaCSS(/^{origin}\/tr\/seri\/[^/]+$/, 'ol.breadcrumb__list li:last-of-type span:last-of-type')
@Common.MangasMultiPageCSS('article.series-card h3.series-card__title a', Common.PatternLinkGenerator('/titles?page={page}'))
@Common.ChaptersMultiPageCSS<HTMLAnchorElement>('ol.chapter-list li a', Common.PatternLinkGenerator('{id}?chapterPage={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector('span.chapter-list__name').textContent.trim()
}))
@Common.PagesSinglePageCSS('figure[data-page] img')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('kronosscans', 'Kronos Scans', 'https://kronosscans.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Turkish, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }
}