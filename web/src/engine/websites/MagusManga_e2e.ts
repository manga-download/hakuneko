import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'magusmanga',
        title: 'MagusManga'
    },
    container: {
        url: 'https://magustoon.org/series/the-merman-trapped-in-my-lake',
        id: 'the-merman-trapped-in-my-lake',
        title: 'The Merman Trapped in My Lake'
    },
    child: {
        id: 'chapter-1',
        title: 'Chapter 1 Chapter 1'
    },
    entry: {
        index: 12,
        size: 908_958,
        type: 'image/png'
    }
}).AssertWebsite();