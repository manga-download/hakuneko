import { Tags } from '../Tags';
import icon from './BakaMH.webp';
import { Exception } from '../Error';
import { FetchCSS } from '../platform/FetchProvider';
import { WebsiteResourceKey as R } from '../../i18n/ILocale';
import { Chapter, DecoratableMangaScraper, Manga, type MangaPlugin, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('bakamh', 'MiwuMH', 'https://miwumh.com', Tags.Media.Manhwa, Tags.Language.Chinese, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`${this.URI.origin}/manhwa/[^/]+/$`).test(url);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const elements = await this.FetchCSS<HTMLAnchorElement>(`/manhwa/page/${page}/`, 'h3.mkjp-sr__title a');
                const mangas = elements.map(element => new Manga(this, provider, element.pathname, element.textContent.trim()));
                mangas.length > 0 ? yield* mangas : run = false;
            }
        }.call(this));
    }

    public async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const [element] = await this.FetchCSS<HTMLAnchorElement>(url, 'ol.breadcrumb li:last-of-type a');
        return new Manga(this, provider, element.pathname, element.textContent.trim());
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const elements = await this.FetchCSS<HTMLAnchorElement>(manga.Identifier, 'li.mkjp-chapter a:not(.mkjp-chapter__thumb)');
        return elements.map(element => new Chapter(this, manga, element.pathname, element.textContent.trim()));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const elements = await this.FetchCSS<HTMLImageElement>(chapter.Identifier, 'div.reading-content div.page-break img');
        if (elements.length === 0) {
            throw new Exception(R.Plugin_Common_Chapter_UnavailableError);
        }
        return elements.map(element => new Page(this, chapter, new URL(element.dataset.src, this.URI), { Referer: this.URI.href }));
    }

    private async FetchCSS<T extends HTMLElement>(endpoint: string, selector: string): Promise<T[]> {
        return FetchCSS<T>(new Request(new URL(endpoint, this.URI), {
            headers: {
                'Sec-Fetch-Mode': 'navigate',
            }
        }), selector);
    }
}