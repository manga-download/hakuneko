import { Tags } from '../Tags';
import icon from './SubManhwa.webp';
import { Chapter, DecoratableMangaScraper, type Manga } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON, FetchWindowScript } from '../platform/FetchProvider';

@Common.MangaCSS<HTMLImageElement>(/^{origin}\/serie\/[^/]+$/, 'img.sr-cover', (img, uri) => ({
    id: uri.pathname,
    title: img.alt.trim(),
}))
@Common.MangasMultiPageCSS<HTMLAnchorElement>('a.lib-card', Common.PatternLinkGenerator('/biblioteca?page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector('span.lib-title').textContent.trim()
}))
@Common.PagesSinglePageCSS('div#all img.img-responsive')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('submanhwa', 'SubManhwa', 'https://submanhwa.com', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Source.Aggregator, Tags.Language.Spanish, Tags.Rating.Pornographic);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        //trigger Cloudflare at initialization
        return await FetchWindowScript(new Request(new URL('/biblioteca', this.URI)), '');
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const mangaid = await FetchWindowScript<string>(new Request(new URL(manga.Identifier, this.URI)), 'mangaId');
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let offset = 0, run = true; run;) {
                const { html } = await FetchJSON<{ html: string }>(new Request(new URL(`./lista-capitulos/serie/${mangaid}?orden=desc&offset=${offset}&limit=200`, this.URI)));
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const chapters = [...doc.querySelectorAll<HTMLAnchorElement>('a.lc-t')].map(anchor => {
                    return new Chapter(this, manga, anchor.pathname, anchor.text.trim());
                });
                chapters.length > 0 ? yield* chapters : run = false;
                offset += chapters.length;
            }
        }.call(this));

    }
}