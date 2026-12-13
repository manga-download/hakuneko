import { Tags } from '../Tags';
import icon from './CiaoPlus.webp';
import { KodanshaBase } from './templates/KodanshaBase';

export default class extends KodanshaBase {

    public constructor() {
        super('ciaoplus', 'Ciao Plus', 'https://ciao.shogakukan.co.jp', Tags.Media.Manga, Tags.Language.Japanese, Tags.Source.Official);

        this.InitDRM({
            baseURL: this.URI.origin,
            apiURL: 'https://api.ciao.shogakukan.co.jp/',
            viewerURL: undefined,
            additionalParams: { version: '6.0.0', platform: '3' },
            hashHeader: { name: 'X-Bambi-Hash', seed: '' },
            additionalHeaders: { 'X-Bambi-Is-Crawler': 'false' },
            userIdEndpoints: undefined,
            userIdHeaderName: undefined
        });
    }

    public override get Icon() {
        return icon;
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/comics/title/\\d+/.*`).test(url);
    }

    protected override MangaIdFromURL(url: string): string {
        return new URL(url).pathname.split('/').at(3);
    }
}