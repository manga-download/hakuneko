import { Tags } from '../Tags';
import icon from './ScantradUnion.webp';
import { DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

function ChapterInfoExtractor(element: HTMLDivElement) {
    const number = element.querySelector<HTMLSpanElement>('span.chapter-number').innerText.trim();
    let title = element.querySelector<HTMLSpanElement>('span.chapter-name').innerText.trim();
    title = title.length ? ' - ' + title : title;
    title = (number + title).trim();
    const id = element.querySelector<HTMLAnchorElement>('div.buttons a.btnlel:not([onclick])').pathname;
    return { id, title };
}

@Common.MangaCSS(/^{origin}\/manga\/[^/]+\/$/, 'div.projet-description > h2')
@Common.MangasMultiPageCSS('main article div.entry-post > h2 > a', Common.PatternLinkGenerator('/manga/page/{page}/'))
@Common.ChaptersSinglePageCSS('div.name-chapter', undefined, ChapterInfoExtractor)
@Common.PagesSinglePageJS(`
    new Promise(async (resolve, reject) => {
        let imagesData = obj.images;
        if (!imagesData) {
            const response = await fetch(obj.images_url);
            imagesData = await response.json();
        }
        const [, , manga_slug, chapter, image] = location.pathname.split('/');

        resolve(imagesData.map(
            img => location.origin + '/wp-manga/' + manga_slug + '_' + img.manga_id + '/ch_' + img.chapter_number + '/' + img.image_name
        ));
    })`
, 500)
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('scantradunion', `Scantrad Union`, 'https://scantrad-union.com', Tags.Language.French, Tags.Source.Scanlator, Tags.Media.Manga, Tags.Media.Manhua, Tags.Media.Manhwa);
    }

    public override get Icon() {
        return icon;
    }
}