import { Tags } from '../Tags';
import icon from './DuaLeoTruyen.webp';
import { FetchHTML, FetchWindowScript } from '../platform/FetchProvider';
import { type Chapter, DecoratableMangaScraper, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { GetBytesFromHex, GetBytesFromURLBase64, GetBytesFromUTF8, GetHexFromBytes, GetUTF8FromBytes } from '../BufferEncoder';
import { XOR } from '../Crypto';
import { LCG } from '../Random';

// TODO: Are all of these fields really used?
type PagesConfig = {
    a: string; // image/canvas attribute
    b: string; // image/canvas attribute
    c: number; // increment for LCG
    cc: string; // canvas classes
    ci: string; // image classes
    e: string; // image attribute
    h: string[]; // CDN hosts
    k: string; // hex string => HMAC key
    m: number; // Multiplicator for LCG
    p: string; // random version prefix for image name
    t: string[]; //canvas tokens
    x: number; //seed mask
};

@Common.MangaCSS(/^{origin}\/truyen-tranh\/[^/]+$/, 'ol.breadcrumb li:last-of-type')
@Common.MangasMultiPageCSS<HTMLAnchorElement>('div.li_truyen > a:has(img)', Common.PatternLinkGenerator('/truyen-hoan-thanh?page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector<HTMLDivElement>('div.name').textContent.trim()
}))
@Common.ChaptersSinglePageCSS('div.chapter-item a', undefined, Common.AnchorInfoExtractor(true))
@Common.ImageAjax()
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('dualeotruyen', 'DuaLeoTruyen', 'https://dualeotruyenzp.com', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Media.Manga, Tags.Language.Vietnamese, Tags.Source.Aggregator, Tags.Accessibility.DomainRotation, Tags.Rating.Pornographic);
    }

    public override get Icon() {
        return icon;
    }

    public override async Initialize(): Promise<void> {
        // Latest Domain: https://www.facebook.com/dualeotruyen2/about
        this.URI.href = await FetchWindowScript(new Request(this.URI), `window.location.origin;`, 0);
        console.log(`Assigned URL '${this.URI}' to ${this.Title}`);
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const chapterURL = new URL(chapter.Identifier, this.URI);

        const dom = await FetchHTML(new Request(chapterURL, {
            headers: {
                'Sec-Fetch-Dest': 'document',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Site': 'same-origin'
            }
        }));

        const cfg = await this.ReadConfigFromScript(dom);
        const { cc, ci, a, t } = cfg;

        const canvases = dom.querySelectorAll(`canvas.${cc}`);
        for (let index = 0; index < canvases.length; index++) {
            canvases[index].setAttribute('__v7', t[t.length - 1 - index]);
        }

        const targets = `img.${ci}[${a}], canvas.${cc}`;
        const imgs = [...dom.querySelectorAll<HTMLImageElement | HTMLCanvasElement>(targets)];

        // Filter decoys pages
        const pages = await Promise.all(
            imgs.map(async (element) => {
                const link = await this.PageExtractor(element, cfg);
                return link ? new Page(this, chapter, new URL(link, chapterURL), { Referer: this.URI.href }) : null;
            })
        );
        return pages.filter(page => page);
    }

    private async PageExtractor(img: HTMLImageElement | HTMLCanvasElement, cfg: PagesConfig): Promise<string | null> {
        let result = null;
        const uri = this.UnpackImageToken(img, cfg);

        // now we have a pseudo URL. The last part of the pathname still needs decryption and validation.
        const { k, p } = cfg;
        const secretBytes = GetBytesFromHex(k);

        let [, basename, extension] = uri.pathname.match(/\/([^./]+)\.(.*)$/);
        try {
            basename = basename.slice(p.length);
            const payload = GetBytesFromURLBase64(basename);

            const nonce = payload.subarray(0, 8);
            const cipher = payload.subarray(8, payload.length - 10);
            const mac = GetHexFromBytes(payload.subarray(payload.length - 10));
            const xorKey = await this.ComputeXORKey(secretBytes, cipher.length, nonce, true);

            const nameBytes = XOR(cipher, xorKey);
            const message = new Uint8Array([...cipher, ...nonce, ...nameBytes]);

            // HMAC is used to filter decoys (fake pages)
            const key = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
            const signature = GetHexFromBytes(new Uint8Array(await crypto.subtle.sign('HMAC', key, message)));

            if (mac === signature.substring(0, 20)) {
                // Real page
                uri.pathname = uri.pathname.split('/').toSpliced(-1, 1, `${GetUTF8FromBytes(nameBytes)}.${extension}`).join('/');
                result = uri.href;
            } else {
                // Fake page
                result = null;
            }

        } catch { }

        return result;
    }

    /**
     * Extract and decrypt the config from the chapter page script.
     * The config is used to decrypt the image URLs.
     */
    private async ReadConfigFromScript(doc: HTMLDocument): Promise<PagesConfig> {

        const scripts = Array.from(doc.querySelectorAll('script')).reverse();
        let configDatascript = null;
        const attributes: string[] = [];

        for (const script of scripts) {
            attributes.length = 0;
            if (script.attributes.length < 5) {
                continue;
            }
            for (const attr of script.attributes) {
                if (/^data-[a-z][a-z0-9]{5}$/.test(attr.name)) {
                    attributes.push(attr.name);
                }
            }
            if (attributes.length === 5) {
                configDatascript = script;
                break;
            }
        };

        attributes.sort((self, other) => self < other ? 1 : -1);

        const raw = attributes.map(attr => configDatascript.getAttribute(attr)).join('');
        const decodedRaw = GetBytesFromURLBase64(raw);
        const seed2 = decodedRaw.subarray(0, 4);
        const stream = await this.ComputeXORKey(seed2, decodedRaw.length - 4, GetBytesFromUTF8('Wm3B'));
        const bytes = decodedRaw.subarray(4);

        const cfg = JSON.parse(GetUTF8FromBytes(XOR(bytes, stream)));
        return {
            cc: cfg[0], x: cfg[1], e: cfg[2], h: cfg[3], m: cfg[4], k: cfg[5],
            a: cfg[6], t: cfg[7], p: cfg[8], c: cfg[9], ci: cfg[10], b: cfg[11]
        };
    }

    private async ComputeXORKey(seed: Uint8Array, length: number, magic: Uint8Array, counterBeforeMagic = false): Promise<Uint8Array<ArrayBuffer>> {
        const stream = new Uint8Array(length);
        let filled = 0;
        let counter = 0;
        while (filled < stream.length) {
            const material = new Uint8Array(seed.length + magic.length + 2);
            material.set(seed, 0);
            const counterOffset = seed.length + (counterBeforeMagic ? 0 : magic.length);
            material[counterOffset] = counter >>> 8 & 255;
            material[counterOffset + 1] = counter & 255;
            material.set(magic, seed.length + (counterBeforeMagic ? 2 : 0));
            counter++;

            const block = await crypto.subtle.digest('SHA-256', material);

            const count = Math.min(block.byteLength, stream.length - filled);
            stream.set(new Uint8Array(block, 0, count), filled);
            filled += count;
        }
        return stream;
    }

    /**
     * Use IMG/canvas attributes to generate an `URL` for the image.
     */
    private UnpackImageToken(img: HTMLImageElement | HTMLCanvasElement, cfg: PagesConfig): URL {
        const { a: attribute1, b: attribute2, e: attribute3, x: seedMask, m: multiplier, c: increment, h: hosts } = cfg;
        if (img instanceof HTMLCanvasElement) {
            return this.UnmaskToken(hosts, img.getAttribute('__v7'), seedMask ^ 0x6E, 113, 77, 23, false);
        }
        const raw = `${img.getAttribute(attribute1)}${img.getAttribute(attribute3)}${img.getAttribute(attribute2)}`;
        return this.UnmaskToken(hosts, raw, seedMask, multiplier, increment, 37, true);
    }

    /**
     * Decrypt image "URL" using LCG and XOR
     */
    private UnmaskToken(hosts: string[], token: string, seedMask: number, mul: number, add: number, mix: number, seedAtEnd: boolean): URL {

        const bytes = GetBytesFromURLBase64(token);
        const offset = seedAtEnd ? 0 : 1;
        const state = bytes[seedAtEnd ? bytes.length - 1 : 0] ^ seedMask;
        const decoded = new Uint8Array(bytes.length - 1);

        const rng = LCG(state, mul, add, 256);
        for (let index = 0; index < decoded.length; index++) {
            decoded[index] = bytes[index + offset] ^ rng.next().value ^ index * mix & 255;
        }

        const result = GetUTF8FromBytes(decoded);
        const hostIndex = result.charCodeAt(result.length - 1) - 48;

        return new URL(result.substring(0, result.length - 1), hosts[hostIndex]);
    }
}