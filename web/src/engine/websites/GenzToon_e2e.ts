import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'genztoon',
        title: 'GenzToon'
    },
    container: {
        url: 'https://genztoons.net/a-bad-person',
        id: '/a-bad-person',
        title: 'A Bad Person'
    },
    child: {
        id: '/a-bad-person-chapter-120',
        title: 'Chapter 120',
    },
    entry: {
        index: 0,
        size: 1_119_635,
        type: 'image/jpeg'
    }
}).AssertWebsite();