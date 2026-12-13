import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'eshadow',
        title: 'EShadow',
    },
    container: {
        url: 'https://shadowss.net/manga/one-piece',
        id: '/manga/one-piece',
        title: 'ون بيس'
    },
    child: {
        id: 'chapter-1200',
        title: 'Chapter 1200'
    },
    entry: {
        index: 0,
        size: 560_954,
        type: 'image/webp'
    }
}).AssertWebsite();