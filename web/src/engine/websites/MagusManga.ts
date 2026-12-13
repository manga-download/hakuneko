import { Tags } from '../Tags';
import icon from './MagusManga.webp';
import { EzMangaBase } from './templates/EzMangaBase';

export default class extends EzMangaBase {

    public constructor() {
        super('magusmanga', 'MagusManga', 'https://magustoon.org', Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Media.Manga, Tags.Language.English, Tags.Source.Aggregator);
        this.WithApiURL('https://api.magustoon.org/api/v1/');
    }

    public override get Icon() {
        return icon;
    }
}