import { Tags } from '../Tags';
import icon from './ShonenMagazine.webp';
import { KodanshaBase } from './templates/KodanshaBase';

export default class extends KodanshaBase {

    public constructor() {
        super('shonenmagazine', '週刊少年マガジ (Weekly Shonen Magazine & Pocket Magazine)', 'https://pocket.shonenmagazine.com', Tags.Media.Manga, Tags.Language.Japanese, Tags.Source.Official);
        this.InitDRM({
            baseURL: this.URI.origin,
            apiURL: 'https://api.pocket.shonenmagazine.com/',
            viewerURL: 'https://se-api.pocket.shonenmagazine.com/',
            additionalParams: undefined,
            hashHeader: {
                name: 'X-Manga-Hash', seed: ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // SHA256('')
                    'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e', // SHA512('')' },
                ].join('_')
            },
            additionalHeaders: { 'X-Manga-Is-Crawler': 'false', 'X-Manga-Platform': '3' },
            userIdEndpoints: ['/episode/list', '/web/episode', '/web/episode/viewer'],
            userIdHeaderName: 'X-Manga-Client-Id'
        });
        this.WithAlphabet(0, 'svdk0m7acl').WithAlphabet(1, 'q6jtf2xnog');
    }

    public override get Icon() {
        return icon;
    }

    public override ValidateMangaURL(url: string): boolean {
        return new RegExpSafe(`^${this.URI.origin}/title/\\d+/.*`).test(url);
    }
}