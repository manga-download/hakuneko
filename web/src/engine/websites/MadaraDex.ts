import { Tags } from '../Tags';
import icon from './MadaraDex.webp';
import { type Chapter, DecoratableMangaScraper, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { Fetch, FetchCSS, FetchWindowScript } from '../platform/FetchProvider';
import type { Priority } from '../taskpool/DeferredTask';
import { AddAntiScrapingDetection, FetchRedirection } from '../platform/AntiScrapingDetection';
import { GetBytesFromBase64, GetBytesFromURLBase64, GetBytesFromUTF8, GetURLBase64FromBytes } from '../BufferEncoder';
import { DecryptAES } from '../Crypto';
import { RandomHex } from '../Random';

type ChapterData = {
    success: boolean;
    data: {
        challenge?: string;
        grant?: string;
        expiresAt?: number;
        serverTime?: number;
        pages?: Array<Array<string>>;
        cipher: {
            revision: string;
            revisionProof: string;
            tickets: string[];
        };
    };
};

type ImagePage = {
    asset: string;
    path: string;
    ticket: string;
    url: string;
};

type PageData = {
    grant: string;
    id: string;
    expiresAt: number;
    serverTime: number;
    imagePage: ImagePage;
    revisionProof: string;
    monotonicStart: number;
    wallStart: number;
    privateKey: string;
};

type ParsedChapterData = {
    grant: string;
    id: string;
    expiresAt: number;
    serverTime: number;
    imagePages?: ImagePage[];
    revisionProof: string;
    monotonicStart: number;
    wallStart: number;
};

AddAntiScrapingDetection(async invoke => invoke(`
    new Promise(async (resolve, reject) => {
        if (window.location.hash) {
            if (window.location.hash.startsWith('#chal|')) {
                const [ , challenge] = window.location.hash.split('|');
                RenderCaptcha(challenge) ;
                return;
            }         
            else {
                document.body.innerHTML = window.location.hash;
                return resolve(${FetchRedirection.None});
            }
        }

        function RenderCaptcha(challenge) {
            document.head.replaceChildren();
            document.body.innerHTML = '<div id="cf-turnstile" style="display: grid; height: 100vh; place-items: center;"></div>';
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.onerror = reject;
            script.onload = () => window.turnstile.render('#cf-turnstile', {
                action: window.mdxImageProtection.action,
                sitekey: window.mdxImageProtection.siteKey,
                cData: challenge,
                callback: async token => {
                    window.location.hash = token;
                    resolve(${FetchRedirection.Automatic});
                    setTimeout(() => window.location.reload(), 500);
                },
                'before-interactive-callback': () => resolve(${FetchRedirection.Interactive}),
            });
            document.head.appendChild(script);
        }
        return resolve(${FetchRedirection.None});
    });

`), /^https:\/\/madaradex\.org\/title\/[^/]+\/[^/]+/);

@Common.MangaCSS(/^{origin}\/title\/[^/]+\/$/, 'meta[property="og:title"]')
@Common.MangasMultiPageCSS('article div.mdxr-card-copy h3 a', Common.PatternLinkGenerator('/all/?mdxr_page={page}'))
@Common.ChaptersMultiPageCSS<HTMLAnchorElement>('li.wp-manga-chapter a', Common.PatternLinkGenerator('{id}?mdxr_chapter_page={page}'), 0, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector('span.mdxr-chapter-name').textContent.trim(),
}))
export default class extends DecoratableMangaScraper {

    public constructor() {
        super('madaradex', 'MadaraDex', 'https://madaradex.org', Tags.Media.Manhwa, Tags.Language.English, Tags.Rating.Pornographic, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }

    public override Initialize(): Promise<void> {
        return FetchWindowScript(new Request(this.URI), `cookieStore.set('mdxr_age_v1', '1')`);
    }

    private async GenerateChapterKeys(): Promise<{ publicKey: string, privateKey: string }> {
        const keyPair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        return {
            publicKey: GetURLBase64FromBytes(new Uint8Array(await crypto.subtle.exportKey('spki', keyPair.publicKey))),
            privateKey: GetURLBase64FromBytes(new Uint8Array(await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)))
        };
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { publicKey, privateKey } = await this.GenerateChapterKeys();

        const chapterUrl = new URL(chapter.Identifier, this.URI);
        const claimsElements = await FetchCSS(new Request(chapterUrl), 'img[data-mdx-chapter-claim]');
        const claims = [...new Set([...claimsElements].map(img => img.getAttribute('data-mdx-chapter-claim')))];

        let pagesData = await this.GrantAccess(chapterUrl, claims[0], publicKey);
        if (!pagesData.success) {
            const challenge = pagesData.data?.challenge;
            chapterUrl.hash = `chal|${challenge}`;
            const token = await FetchWindowScript<string>(new Request(chapterUrl), 'window.location.hash.slice(1)');
            chapterUrl.hash = '';
            pagesData = await this.GrantAccess(chapterUrl, claims[0], publicKey, challenge, token);
        }

        const { grant, id, expiresAt, monotonicStart, serverTime, imagePages, wallStart, revisionProof } = this.ParseGrantData(pagesData);
        return imagePages.map(imagePage => {
            const page = new Page<PageData>(this, chapter, new URL(imagePage.url), {
                Referer: chapterUrl.href,
                grant,
                id,
                expiresAt,
                imagePage,
                monotonicStart,
                serverTime,
                revisionProof,
                wallStart,
                privateKey
            });
            return page;
        });
    }

    private async GrantAccess(chapterURL: URL, claim: string, publicKey: string, challenge: string = '', token: string = ''): Promise<ChapterData> {
        // do that in a browser context because cookies & we need the server response body. 403 would trigger an exception
        return FetchWindowScript<ChapterData>(new Request(chapterURL), `
            new Promise(async (resolve, reject) => {
                try {
                    document.head.replaceChildren();
                    document.body.innerHTML = '';
                    const response = await fetch('/mdx-reader-access/', {
                        method: 'POST', mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
                        cache: 'no-store',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                        body: new URLSearchParams({
                            chapter_claim: '${claim}',
                            reader_public_key: '${publicKey}',
                            chapter_challenge: '${challenge}',
                            'cf-turnstile-response': '${token}',
                            manual_verification: '0',
                        }).toString()
                    });
                    const result = await response.json();
                    resolve(result);
                } catch (error) {
                    reject(error);
                }
            });
        `);
    };

    private ParseGrantData(data: ChapterData): ParsedChapterData {
        const { grant, expiresAt, serverTime, pages: manifest, cipher } = data.data;
        const canCache = /^[a-f0-9]{32}$/.test(cipher?.revision || '') && /^[A-Za-z0-9_-]{32}$/.test(cipher.revisionProof);
        const revisionProof = canCache ? cipher.revisionProof : null;
        const id = typeof grant === 'string' && grant.match(/^\d{10}\.([a-f0-9]{32})\.[A-Za-z0-9_-]{122}\.[A-Za-z0-9_-]{32}$/).at(1);
        const imagePages = manifest.map((item, index) => {
            const [path, ticket] = item;
            const url = new URL(path.replace(/^\/mdx-reader-image\//, '/mdx-reader-cipher/v1/'), this.URI);
            url.searchParams.set('mdx_asset', canCache ? `${cipher.revision}.${cipher.tickets[index]}` : null);
            const cacheTicket = canCache ? cipher.tickets[index] : null;
            const asset = typeof cacheTicket === 'string' && /^[A-Za-z0-9_-]{32}$/.test(cacheTicket) ? `${cipher.revision}.${cacheTicket}` : null;
            return { path, ticket, asset, url: url.href };
        });
        const monotonicStart = performance.now();
        const wallStart = Date.now();
        return { grant, id, expiresAt, serverTime, revisionProof, imagePages, monotonicStart, wallStart };
    }

    public override async FetchImage(page: Page<PageData>, priority: Priority, signal: AbortSignal): Promise<Blob> {
        const { grant, imagePage: { asset, path }, revisionProof, Referer, privateKey } = page.Parameters;
        return this.imageTaskPool.Add(async () => {

            const imageResponse = await Fetch(new Request(page.Link, {
                mode: 'same-origin',
                credentials: 'same-origin',
                redirect: 'error', signal,
                headers: {
                    Referer,
                    'Sec-Fetch-Dest': 'empty',
                    'Sec-Fetch-Mode': 'same-origin',
                    'Sec-Fetch-Site': 'same-origin',
                }
            }));
            const encrypted = new Uint8Array(await imageResponse.arrayBuffer());

            const proof = await this.GenerateSignature(privateKey, page.Parameters);
            const response = await Fetch(new Request(new URL(path, this.URI), {
                method: asset ? 'POST' : 'GET',
                signal,
                headers: {
                    'X-MDX-Reader-Grant': grant,
                    'X-MDX-Reader-Proof': proof,
                    ...asset && {
                        'X-MDX-Cipher-Asset': asset,
                        'X-MDX-Cipher-Revision': revisionProof
                    },
                    Origin: this.URI.origin,
                    Referer,
                    'Sec-Fetch-Dest': 'empty',
                    'Sec-Fetch-Mode': 'same-origin',
                    'Sec-Fetch-Site': 'same-origin',
                }
            }));
            const key = GetBytesFromBase64(await response.text());
            const result = new Uint8Array(await DecryptAES(encrypted.subarray(12), key, { name: 'AES-GCM', iv: encrypted.subarray(0, 12) })).slice(1);
            return Common.GetTypedData(result.buffer);
        }, priority, signal);
    };

    private async GenerateSignature(privateKeyStr: string, pageData: PageData): Promise<string> {
        const privateKey = await crypto.subtle.importKey('pkcs8', GetBytesFromURLBase64(privateKeyStr), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
        const { id, serverTime, monotonicStart, wallStart, imagePage: { asset, path, ticket } } = pageData;
        const timestamp = String(Math.floor(serverTime + Math.max(performance.now() - monotonicStart, Date.now() - wallStart) / 1000));
        const nonce = RandomHex(24);
        const payload = [asset ? 'reader-cipher-key-v1' : 'reader-image-v1', id, timestamp, nonce, path];
        if (asset) payload.push(asset);
        const raw = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, GetBytesFromUTF8(payload.join('|')));
        return [timestamp, nonce, ticket, GetURLBase64FromBytes(this.SignatureDer(raw))].join('.');
    }

    private SignatureDer(bytes: ArrayBuffer): Uint8Array {
        const raw = new Uint8Array(bytes);
        if (raw.length !== 64) throw new Error('invalid-signature');
        const integer = (value) => {
            let start = 0;
            while (start < value.length - 1 && value[start] === 0) start++;
            const part = value.subarray(start);
            const padding = part[0] & 0x80 ? [0] : [];
            return [2, part.length + padding.length, ...padding, ...part];
        };
        const pair = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))];
        return new Uint8Array([0x30, pair.length, ...pair]);
    }
}