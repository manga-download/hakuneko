import { Tags } from '../Tags';
import icon from './Luscious.webp';
import { type Chapter, DecoratableMangaScraper, Manga, Page, type MangaPlugin } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON, FetchWindowScript } from '../platform/FetchProvider';

type APIResult<T> = {
    info: {
        has_next_page: boolean;
    };
    items: T;
};

type APIManga = {
    id: string;
    title: string;
    slug: string;
    url: string;
};

type APIPage = {
    urlToOriginal: string;
    urlToVideo: string;
    thumbnails: {
        url: string;
        size: string;
        height: number;
        width: number;
    }[];
};

@Common.ChaptersUniqueFromManga()
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/api/v1/`;

    public constructor() {
        super('luscious', 'Luscious', 'https://www.luscious.net', Tags.Media.Comic, Tags.Media.Manga, Tags.Language.Multilingual, Tags.Source.Aggregator, Tags.Rating.Pornographic);
    }

    public override get Icon() {
        return icon;
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/albums/[^/]+/$`).test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const mangaUrl = new URL(url);
        const title = await FetchWindowScript<string>(new Request(mangaUrl), `document.querySelector('main h1[class*="album_page-module__albumHeading"]').textContent.trim();`, 1500);
        return new Manga(this, provider, mangaUrl.pathname.match(/_(\d+)\/?$/).at(1), title);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {
            for (let page = 1, run = true; run; page++) {
                const { items, info: { has_next_page } } = await this.FetchAPI<APIManga[]>('./album/list', {
                    display: 'date_trending',
                    filters: [],
                    page,
                    items_per_page: 30//dont change items_per_page to more than 30
                });
                const mangas = items.map(({ id, title }) => new Manga(this, provider, id, title.trim()));
                yield* mangas;
                run = has_next_page;
            }
        }.call(this));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        type This = typeof this;
        return Array.fromAsync(async function* (this: This) {

            for (let page = 1, run = true; run; page++) {
                const { info: { has_next_page }, items } = await this.FetchAPI<APIPage[]>('./picture/list_in_album',
                    {
                        display: 'position',
                        filters: [{ name: 'album_id', value: chapter.Identifier }],
                        items_per_page: 50,
                        page
                    }
                );
                const pages = items.map(({ thumbnails, urlToOriginal, urlToVideo }) => {
                    const pageUrl = urlToVideo ? urlToVideo.replace('.mp4', '.gif')
                        : urlToOriginal ? urlToOriginal
                            : thumbnails.reduce((max, thumbnail) => {
                                const maxArea = max.height * max.width;
                                const currentArea = thumbnail.height * thumbnail.width;
                                return currentArea > maxArea ? thumbnail : max;
                            }).url;
                    return new Page(this, chapter, new URL(pageUrl));
                });
                yield* pages, run = has_next_page;
            }
        }.call(this));
    }

    private async FetchAPI<T extends JSONElement>(endpoint: string, body: JSONElement): Promise<APIResult<T>> {
        return FetchJSON<APIResult<T>>(new Request(new URL(endpoint, this.apiURL), {
            method: 'POST',
            body: JSON.stringify(body),
            headers: {
                Origin: this.URI.origin,
                Referer: this.URI.href,
                'X-Requested-With': 'XMLHttpRequest'
            }
        }));
    }
}