import { FetchCSS, FetchWindowScript } from '../platform/FetchProvider';
import { DecoratableMangaScraper, Manga, type MangaPlugin } from '../providers/MangaPlugin';
import { Tags } from '../Tags';
import icon from './AsuraScans.webp';
import * as Common from './decorators/Common';
import * as MangaStream from './decorators/WordPressMangaStream';

const excludes = [
    /panda_gif_large/i,
    /2021\/04\/page100-10\.jpg/i,
    /2021\/03\/20-ending-page-\.jpg/i,
    /ENDING-PAGE/i,
    /EndDesignPSD/i
];

function CleanPathName(uri: URL | HTMLAnchorElement) {
    return uri.pathname.replace(/-[a-f0-9]+$/, '');
};

@Common.MangasMultiPageCSS<HTMLAnchorElement>('div#series-grid div.series-card div a', Common.PatternLinkGenerator('/browse?page={page}'), 0, anchor => ({
    id: CleanPathName(anchor),
    title: anchor.textContent.trim()
}))
@Common.ChaptersSinglePageJS(`
    new Promise( resolve => {
        const element = document.querySelector('astro-island[component-url*="ChapterListReact"]');
        resolve(JSON.parse(element.getAttribute('props')).chapters[1].map(chapter => {
            return {
               id: '/comics/'+ chapter[1].series_slug[1] + '/chapter/'+ chapter[1].number[1],
               title : ['Chapter', chapter[1].number[1], chapter[1].title?.at(1)].join(' ').trim()
            };
        }));
    });
`, 1000)
@MangaStream.PagesSinglePageJS(excludes, `
    new Promise(resolve => {
        const element = document.querySelector('astro-island[component-url*="ChapterReader"]');
        element.hydrator = () => (_, props) => {
            resolve(props.pages.map(( { url }) => url));
        };
        element.hydrate();
    });
`, 1000)
@Common.ImageAjax(true)
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('asurascans', 'Asura Scans', 'https://asurascans.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.English, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        this.URI.href = await FetchWindowScript<string>(new Request(new URL('/comics', this.URI)), 'window.location.origin');
        console.log(`Assigned URL '${this.URI}' to ${this.Title}`);
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/comics/[^/]+$`).test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const mangaUrl = new URL(url, this.URI);
        const [element] = await FetchCSS(new Request(mangaUrl, {
            headers: {
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            }
        }), 'article h1');
        return new Manga(this, provider, CleanPathName(mangaUrl), element.textContent.trim());
    }
}