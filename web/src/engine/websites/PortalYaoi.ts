import { Tags } from '../Tags';
import icon from './PortalYaoi.webp';
import type { Chapter } from '../providers/MangaPlugin';
import { DecoratableMangaScraper, Page } from '../providers/MangaPlugin';
import * as Madara from './decorators/WordPressMadara';
import * as Common from './decorators/Common';
import { FetchWindowPreloadScript } from '../platform/FetchProvider';

@Madara.MangaCSS(/^{origin}\/manga\/[^/]+\/$/, 'meta[property="og:title"]')
@Madara.MangasMultiPageCSS('div.manga-item h3.manga-title a', 0, '/manga/page/{page}/')
@Madara.ChaptersSinglePageAJAXv2('li.c-manga-chapter a')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('portalyaoi', 'Portal Yaoi', 'https://portalyaoi.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.Portuguese, Tags.Rating.Pornographic, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const images = await FetchWindowPreloadScript<string[]>(new Request(new URL(chapter.Identifier, this.URI)), `
            // Bypass Ad-Block Detections
            (() => {
                Object.defineProperty(window, 'lbl_adblock_detected', {
                    get: () => false,
                    set: value => undefined,
                });
                window.fetch = new Proxy(window.fetch, {
                    apply: (target, thisArg, argArray) => {
                        const [input] = argArray;
                        const url = input?.url || input;
                        if (!url.match(/googlesyndication|doubleclick/)) return Reflect.apply(target, thisArg, argArray);
                    },
                });
                Node.prototype.appendChild = new Proxy(Node.prototype.appendChild, {
                    apply: (target, thisArg, argArray) => {
                        const [node] = argArray;
                        if (node.nodeName !== 'SCRIPT' || !node.src.match('googlesyndication|doubleclick')) return Reflect.apply(target, thisArg, argArray);
                    },
                });
            })();
        `, `
            new Promise(resolve => setInterval(() => {
                try {
		            document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		            const images = [...document.querySelectorAll('.wp-manga-chapter-img')].map(({ dataset, src }) => dataset.pySrc ?? dataset.src ?? src);
		            if (images.length && images.every(src => src.startsWith('http'))) resolve(images);
		        } catch { };
	        }, 250));
         `);
        return images.map(src => new Page(this, chapter, new URL(src, this.URI)));
    }
}