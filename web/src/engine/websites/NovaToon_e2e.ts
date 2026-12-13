import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'novatoon',
        title: 'NovaToon'
    },
    container: {
        url: 'https://novatoon.com/manga/reincarnation-of-the-veteran-soldier/',
        id: '/manga/reincarnation-of-the-veteran-soldier/',
        title: 'Reincarnation of the Veteran Soldier'
    },
    child: {
        id: '/reincarnation-of-the-veteran-soldier-chapter-1/',
        title: 'Chapter 1'
    },
    entry: {
        index: 0,
        size: 634_050,
        type: 'image/webp'
    }
}).AssertWebsite();