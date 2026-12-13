import { Tags } from '../Tags';
import icon from './ComicFuz.webp';
import protoTypes from './ComicFuz.proto?raw';
import protobuf from 'protobufjs';
import { GetBytesFromHex } from '../BufferEncoder';
import { DecryptAES } from '../Crypto';
import type { Priority } from '../taskpool/TaskPool';
import { FetchProto, FetchWindowScript } from '../platform/FetchProvider';
import { DecoratableMangaScraper, type MangaPlugin, Manga, Chapter, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';

type APIManga = {
    manga: {
        id: number;
        title: string;
    };
};

type APIMangas = {
    mangas: APIManga['manga'][];
}

type APIChapters = {
    chapters: {
        chapters: {
            id: number;
            title: string;
            points: {
                amount: number;
            };
        }[];
    }[];
}

type APIPages = {
    viewerData: {
        pages: {
            image: {
                imageUrl: string;
                iv: string;
                encryptionKey: string;
                isExtraPage: boolean;
            };
        }[];
    }[];
};

type PageParameters = {
    keyData?: string;
    iv?: string;
};

export default class extends DecoratableMangaScraper {

    private readonly apiURL = 'https://api.comic-fuz.com/v1/';
    private readonly imgURL = 'https://img.comic-fuz.com';

    public constructor() {
        super('comicfuz', 'COMIC FUZ', 'https://comic-fuz.com', Tags.Media.Manga, Tags.Language.Japanese, Tags.Source.Official);
    }

    public override get Icon() {
        return icon;
    }

    private async FetchProtoAPI<T extends JSONElement>(endpoint: string, payload: JSONObject, requestProtoTypeName: string, responseProtoTypeName: string, useWindow = false) {
        Object.assign(payload, { deviceInfo: { deviceType: 2 } });
        const root = protobuf.parse(protoTypes, { keepCase: true }).root;
        const body = new Uint8Array(root.lookupType(requestProtoTypeName).encode(payload).finish());
        const url = new URL(endpoint, this.apiURL);
        // TODO : Revise code after Set-Cookie handling

        if (useWindow) {
            const bytes = await FetchWindowScript<number[]>(new Request(this.URI), `
                (async () => {
                    const response = await fetch(${JSON.stringify(url.href)}, {
                        method: 'POST',
                        body: new Uint8Array(${JSON.stringify(Array.from(body))}),
                        credentials: 'include'
                    });
                    if (!response.ok) throw new Error('Comic Fuz viewer request failed: ' + response.status);
                    return Array.from(new Uint8Array(await response.arrayBuffer()));
                })();
            `);
            return root.lookupType(responseProtoTypeName).decode(new Uint8Array(bytes)).toJSON() as T;
        }
        return FetchProto<T>(new Request(url, { body, method: 'POST' }), protoTypes, responseProtoTypeName);
    }

    private async FetchMangaDetail<T extends APIManga | APIChapters>(mangaId: string): Promise<T> {
        return this.FetchProtoAPI<T>('./manga_detail', { mangaId }, 'ComicFuz.MangaDetailRequest', 'ComicFuz.MangaDetailResponse');
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/manga/\\d+$`).test(url);
    }

    public override async FetchManga(provider: MangaPlugin, url: string): Promise<Manga> {
        const { manga: { id, title } } = await this.FetchMangaDetail<APIManga>(new URL(url).pathname.split('/').at(-1));
        return new Manga(this, provider, `${id}`, title);
    }

    public override async FetchMangas(provider: MangaPlugin): Promise<Manga[]> {
        const { mangas } = await this.FetchProtoAPI<APIMangas>('./mangas_by_day_of_week', { dayOfWeek: 0 }, 'ComicFuz.MangasByDayOfWeekRequest', 'ComicFuz.MangasByDayOfWeekResponse');
        return mangas.map(({ id, title }) => new Manga(this, provider, `${id}`, title));
    }

    public override async FetchChapters(manga: Manga): Promise<Chapter[]> {
        const { chapters } = await this.FetchMangaDetail<APIChapters>(manga.Identifier);
        return chapters
            .map(({ chapters }) => chapters
                .filter(({ points }) => !(points?.amount > 0))
                .map(({ id, title }) => new Chapter(this, manga, `${id}`, title))).flat();
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const { viewerData: [{ pages }] } = await this.FetchProtoAPI<APIPages>('./web_manga_viewer_2', {
            useTicket: false,
            consumePoint: { event: 0, paid: 0 },
            chapterId: chapter.Identifier
        }, 'ComicFuz.WebMangaViewerRequest', 'ComicFuz.WebMangaViewerResponse', true);

        return pages
            .filter(page => page.image?.imageUrl && page.image.isExtraPage != true)
            .map(({ image: { imageUrl, encryptionKey, iv } }) => new Page<PageParameters>(this, chapter, new URL(imageUrl, this.imgURL), { keyData: encryptionKey, iv }));
    }

    public override async FetchImage(page: Page<PageParameters>, priority: Priority, signal: AbortSignal): Promise<Blob> {
        const data = await Common.FetchImageAjax.call(this, page, priority, signal, true);
        const { keyData, iv } = page.Parameters;
        return keyData && iv ? this.DecryptPicture(data, keyData, iv) : data;
    }

    private async DecryptPicture(encrypted: Blob, keyData: string, iv: string): Promise<Blob> {
        const decrypted = await DecryptAES(await encrypted.arrayBuffer(), GetBytesFromHex(keyData), { name: 'AES-CBC', iv: GetBytesFromHex(iv) });
        return Common.GetTypedData(decrypted);
    }
}