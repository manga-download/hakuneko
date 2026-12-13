import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'lilymanga',
        title: 'Lily Manga'
    },
    container: {
        url: 'https://lilymanga.net/comic/liberty/',
        id: JSON.stringify({ post: '232', slug: '/comic/liberty/' }),
        title: 'Liberty'
    },
    child: {
        id: '/comic/liberty/chapter-01/',
        title: 'Chapter 01'
    },
    entry: {
        index: 0,
        size: 2_093_370,
        type: 'image/png'
    }
}).AssertWebsite();