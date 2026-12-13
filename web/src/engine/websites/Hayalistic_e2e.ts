import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'hayalistic',
        title: 'Hayalistic'
    },
    container: {
        url: 'https://hayalistic.online/series/gorunusculuk',
        id: 'gorunusculuk',
        title: 'Görünüşçülük'
    },
    child: {
        id: '1',
        title: 'Bölüm 1'
    },
    entry: {
        index: 0,
        size: 92_440,
        type: 'image/webp'
    }
}).AssertWebsite();