import { Tags } from '../Tags';
import icon from './AnimeSama.webp';
import { Chapter, DecoratableMangaScraper, type Manga, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchWindowScript } from '../platform/FetchProvider';

function pageScript(chapterIndex: number) {
    return `new Array(dataOeuvre[${chapterIndex}]).fill(0).map((_, index) => 's2/scans/' + nomOeuvre + '/${chapterIndex}/' + (index+1) + '.jpg' )`;
}

@Common.MangaCSS<HTMLImageElement>(/^{origin}\/catalogue\/[^/]+\/$/, '#titreOeuvre')
@Common.MangasMultiPageCSS<HTMLAnchorElement>('a.as-carte-lien:has(span.as-badge-scan)', Common.PatternLinkGenerator('/catalogue/?page={page}'), 0, anchor => ({
    id: anchor.pathname.endsWith('/') ? anchor.pathname : anchor.pathname + '/', //website search result sometimes misses trailing '/'
    title: anchor.querySelector<HTMLHeadingElement>('.as-carte-titre').textContent.trim()
}))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('animesama', 'Anime-Sama', 'https://anime-sama.to', Tags.Media.Manga, Tags.Language.French, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const data = await FetchWindowScript<{ id: string, title: string }[]>(new Request(new URL(`${manga.Identifier}scan/vf/`, this.URI)), 'Object.keys(dataOeuvre).filter(key => parseInt(key)).map(key => ({id: key, title : "Chapitre " +key})).reverse()', 500);
        return data.map(({ id, title }) => new Chapter(this, manga, id, title));
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const data = await FetchWindowScript<string[]>(new Request(new URL(`${chapter.Parent.Identifier}scan/vf/`, this.URI)), pageScript(parseInt(chapter.Identifier)), 500);
        return data.map(page => new Page(this, chapter, new URL(page, this.URI)));
    }
}