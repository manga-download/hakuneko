import { Tags } from '../Tags';
import icon from './NeuManga.webp';
import { DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

@Common.MangaCSS(/^{origin}\/manga\/[^/]+$/, 'div.anime__details__title h3')
@Common.MangasMultiPageCSS('div.product__page__content div:not([class]) div.product__item h5 a', Common.PatternLinkGenerator('/manga?page={page}'))
@Common.ChaptersSinglePageCSS('div.anime__details__episodes a')
@Common.PagesSinglePageJS(`[...document.querySelectorAll('div.read-img img[onerror]')].map(img => img.src);`, 1500)
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('neumanga', `NeuManga`, 'https://01.neumanga.id', Tags.Language.Indonesian, Tags.Media.Manga, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }
}
