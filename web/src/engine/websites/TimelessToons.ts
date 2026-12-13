import { Tags } from '../Tags';
import { KeyoAppV2 } from './templates/KeyoAppV2';
import icon from './TimelessToons.webp';

export default class extends KeyoAppV2 {

    public constructor() {
        super('timelesstoons', 'Timeless Toons', 'https://timelesstoons.net', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.English, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }
}