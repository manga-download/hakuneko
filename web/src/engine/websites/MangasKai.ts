import * as Devalue from 'devalue';
import { Tags } from '../Tags';
import icon from './MangasKai.webp';
import { DecoratableMangaScraper, type MangaPlugin, Manga, Chapter, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchJSON, FetchCSS } from '../platform/FetchProvider';

type MangasRaw = {
    s: [string | number, string | number, ...any[]];
};

type HydratedChapters = {
    data: Record<string, {
        s: {
            chapitres: {
                nom: string;
                slug: string;
            }[];
        };
    }>;
};

type APIPages = {
    pages: {
        u: string;
    }[];
};

@Common.MangaCSS(/^{origin}\/manga\/[^/]+\/?$/, 'meta[property="og:title"]', (el, uri) => ({
    id: uri.pathname.split('/').filter(Boolean).at(-1),
    title: el.getAttribute('content').trim()
}))

@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    private readonly apiURL = `${this.URI.origin}/wp/`;

    public constructor() {
        super('mangaskai', 'Mangas Kai', 'https://mangaskai.com', Tags.Media.Manhwa, Tags.Media.Manga, Tags.Media.Manhua, Tags.Language.French, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        const { s: mangas } = await FetchJSON<MangasRaw>(new Request(new URL(`./oeuvres`, this.apiURL)));
        return mangas.map(manga => new Manga(this, provider, `${manga[2]}`, `${manga[1]}`));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const [script] = await FetchCSS<HTMLScriptElement>(new Request(new URL(`/manga/${manga.Identifier}/`, this.URI)), '#__NUXT_DATA__');
        const { data } = <HydratedChapters>Devalue.parse(script.text, {
            ShallowReactive: (value) => value,
            Reactive: (value) => value,
        });
        return data[`fiche-${manga.Identifier}`].s.chapitres.map(({ slug, nom }) => new Chapter(this, manga, slug, nom));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { pages } = await FetchJSON<APIPages>(new Request(new URL(`./chapitre/${chapter.Parent.Identifier}/${chapter.Identifier}`, this.apiURL)));
        return pages.map(({ u }) => new Page(this, chapter, new URL(u, this.URI)));
    }
}