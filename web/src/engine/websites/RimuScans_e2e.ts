import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture( {
    plugin: {
        id: 'rimuscans',
        title: 'RimuScans'
    },
    container: {
        url: 'https://rimu-scans.com/manga/top-tier-providence',
        id: 'top-tier-providence',
        title: 'Top Tier Providence'
    },
    child: {
        id: 'cmujbpetw0uul11id2x61q2x8',
        title: 'Chapitre 1'
    },
    entry: {
        index: 1,
        size: 188_732,
        type: 'image/jpeg'
    }
}).AssertWebsite();