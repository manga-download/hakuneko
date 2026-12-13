import { Tags } from '../Tags';
import icon from './GenzToon.webp';
import { KeyoAppV2 } from './templates/KeyoAppV2';

export default class extends KeyoAppV2 {

    public constructor() {
        super('genztoon', 'GenzToon', 'https://genztoons.net', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.English, Tags.Source.Aggregator);
    }

    public override get Icon() {
        return icon;
    }
}