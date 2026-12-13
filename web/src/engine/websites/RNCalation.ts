import { Tags } from '../Tags';
import icon from './RNCalation.webp';
import { DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchWindowScript } from '../platform/FetchProvider';
import { AddAntiScrapingDetection, FetchRedirection } from '../platform/AntiScrapingDetection';

AddAntiScrapingDetection(async invoke => {
    return invoke<FetchRedirection>(`
        (() => {
            const form = document.querySelector('#rk_redirect');
            if (form) {
                setTimeout(() => form.submit(), 500);
                return ${FetchRedirection.Automatic};
            } else {
                return ${FetchRedirection.None};
            }
        })();
    `);
}, /https:\/\/rncalation\.online\/leer/);

@Common.MangaCSS(/^{origin}\/comics\/[^/]+$/, 'meta[property="og:title"]')
@Common.MangasMultiPageCSS<HTMLAnchorElement>('a.comic-card', Common.PatternLinkGenerator('/library?page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector('p.leading-snug').textContent.trim()
}))
@Common.ChaptersMultiPageCSS<HTMLAnchorElement>('a', Common.PatternLinkGenerator('{id}/chapters?page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.dataset.chapterLabel
}))
@Common.PagesSinglePageJS(`[...document.querySelectorAll('div.page-wrap img')].map(img => img.dataset.fbLocal ?? img.src)`, 1000)
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('traduccionesamistosas', 'RNCalation', 'https://rncalation.online', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Spanish, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        return FetchWindowScript(new Request(this.URI), `window.cookieStore.set('age_verified', '1')`);
    }
}