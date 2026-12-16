import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'mangaskai',
        title: 'Mangas Kai'
    },

    container: {
        url: 'https://mangaskai.com/manga/top-tier-providence/',
        id: 'top-tier-providence',
        title: 'Top Tier Providence'
    },
    child: {
        id: 'chapitre-163',
        title: 'Chapitre 163'
    },
    entry: {
        index: 1,
        size: 783_877,
        type: 'image/jpeg'
    }
}).AssertWebsite();