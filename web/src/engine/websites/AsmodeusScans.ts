import { Tags } from '../Tags';
import icon from './AsmodeusScans.webp';
import { KeyoAppV2 } from './templates/KeyoAppV2';

// TODO : Novel Support
export default class extends KeyoAppV2 {

    public constructor() {
        super('asmodeusscans', 'Asmodeus Scans', 'https://asmotoon.com', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Media.Novel, Tags.Language.English, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }
}