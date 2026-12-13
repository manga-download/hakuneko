import { Tags } from '../Tags';
import icon from './MistScans.webp';
import { KeyoAppV2 } from './templates/KeyoAppV2';

export default class extends KeyoAppV2 {

    public constructor() {
        super('mistscans', 'Mist Scans', 'https://mistscans.org', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.English, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }
}