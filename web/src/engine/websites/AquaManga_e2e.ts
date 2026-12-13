import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'aquamanga',
        title: 'AquaManga'
    },
    container: {
        url: 'https://aquamanga.io/manga/only-for-love/',
        id: JSON.stringify({ slug: '/manga/only-for-love/' }),
        title: 'Only for Love'
    },
    child: {
        id: '/manga/only-for-love/only-for-love/chapter-53/',
        title: 'Chapter 53'
    },
    entry: {
        index: 0,
        size: 475_292,
        type: 'image/webp'
    }
}).AssertWebsite();