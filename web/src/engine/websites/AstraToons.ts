import { Tags } from '../Tags';
import icon from './AstraToons.webp';
import { FetchJSON } from '../platform/FetchProvider';
import { type MangaPlugin, Manga, DecoratableMangaScraper } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

type APIMangas = {
    html: string;
    has_next: boolean;
};

@Common.MangaCSS(/^{origin}\/[^/]+\/$/, 'title')
@Common.ChaptersMultiPageCSS<HTMLAnchorElement>('ul[data-lista] li a', Common.PatternLinkGenerator('{id}?page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector<HTMLSpanElement>('span.truncate').textContent.trim()
}))
@Common.PagesSinglePageCSS('section[data-capitulo] img')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('astratoons', 'AstraToons', 'https://astratoons.com', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Portuguese, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run ; page++) {
                const { html, has_next } = await FetchJSON<APIMangas>(new Request(new URL(`./manga/ajax/load-more-releases/?page=${page}`, this.URI)));
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const mangas = [...doc.querySelectorAll<HTMLAnchorElement>('article > a')].map(anchor => new Manga(this, provider, anchor.pathname, anchor.title.trim()));
                yield* mangas;
                run = has_next;
            }
        }.call(this));
    }
}