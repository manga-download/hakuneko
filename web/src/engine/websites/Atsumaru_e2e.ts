import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'atsumaru',
        title: 'Atsumaru'
    },
    container: {
        url: 'https://atsu.moe/manga/2VgNt',
        id: '2VgNt',
        title: 'Witch Hat Atelier'
    },
    child: {
        id: 'prIIkU',
        title: 'Chapter 99 [Thunder]'
    },
    entry: {
        index: 2,
        size: 300_010,
        type: 'image/avif'
    }
}).AssertWebsite();