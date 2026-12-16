import { Tags } from '../Tags';
import icon from './CGBum.webp';
import { type Chapter, DecoratableMangaScraper, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import * as MangaStream from './decorators/WordPressMangaStream';
import { FetchWindowPreloadScript } from '../platform/FetchProvider';
import { GetBytesFromHex, GetBytesFromURLBase64, GetUTF8FromBytes } from '../BufferEncoder';
import { XOR } from '../Crypto';
import { XorShift32 } from '../Random';

type PagesData = {
    images: string[];
    ticket: string;
    resources?: string;
    layout?: string;
};

type PackedPayload = [
    [string], // base path
    [number, string][], // Array of [0, imagename]
   // string // signature
];

@MangaStream.MangaCSS(/^{origin}\/komik\/[^\/]+$/, 'div.comic-info h1')
@Common.MangasMultiPageCSS('article.comic-card h3.comic-card-title a', Common.PatternLinkGenerator('/daftar-komik?page={page}'))
@Common.ChaptersSinglePageCSS('div.chapter-grid a')
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('cgbum', 'CGBum', 'https://cgbum.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Media.Manga, Tags.Language.Indonesian, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const eventName = crypto.randomUUID();
        const { images, ticket, resources, layout } = await FetchWindowPreloadScript<PagesData>(new Request(new URL(chapter.Identifier, this.URI)), `
            const nativeJson = Response.prototype.json;
            Response.prototype.json = async function () {
                const data = await nativeJson.call(this);
                if (data?.images || data?.resources) {
                    const result = { images: data.images, ticket: window.__READER_ACCESS.page, resources: data.resources, layout: data.layout };
                    setInterval(() => window.dispatchEvent(new CustomEvent('${eventName}', { detail: result })), 250);
                }
                return data;
            };
        `, `
            new Promise(resolve => {
                window.addEventListener('${eventName}', event => resolve(event.detail), { once: true });
            });
        `, 0, 30_000);

        const finalImages = resources ? this.Decrypt(resources, ticket) : this.FilterImages(images, layout);
        return finalImages.map(image => new Page(this, chapter, new URL(image, this.URI)));
    }

    private FilterImages(images: string[], layout?: string): string[] {
        if (layout === undefined) return images;

        const seed = Number.parseInt(layout.slice(2), 16) >>> 0;
        const amount = (size: number) => size < 1 ? 0 : size <= 5 ? 1 : size <= 20 ? 2 : 3 + (seed & 1);
        let count = 0;
        let decoys = 0;

        for (let candidate = 1; candidate <= 4; candidate++) {
            const size = images.length - candidate;
            if (size > 0 && amount(size) === candidate) {
                count = size;
                decoys = candidate;
                break;
            }
        }

        const random = XorShift32(seed || 0x9e3779b9);
        const span = count - 1;
        const gaps: number[] = [];
        for (let index = 0; index < decoys; index++) {
            const lower = 1 + Math.floor(index * span / decoys);
            const upper = Math.floor((index + 1) * span / decoys);
            const gap = count === 1 ? 1 : lower + random.next().value % (upper - lower + 1);
            gaps.push(gap + index);
        }

        const decoyIndices = new Set(gaps);
        return images.filter((_, index) => !decoyIndices.has(index));
    }

    private Decrypt(resources: string, ticket: string): string[] {
        const key = GetBytesFromHex(ticket.slice(-64));
        const buffer = GetBytesFromURLBase64(resources.slice(2));
        const data = <PackedPayload>JSON.parse(GetUTF8FromBytes(XOR(buffer, key)));
        return data[1].map(([_, image]) => `${data[0][0]}/${image}`);
    }
}