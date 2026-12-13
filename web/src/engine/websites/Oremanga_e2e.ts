import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'oremanga',
        title: 'Oremanga'
    },
    container: {
        url: 'https://www.oremanga.net/manga/op',
        id: 'op',
        title: 'One Piece'
    },
    child: {
        id: '1101',
        title: 'Chapter 1101'
    },
    entry: {
        index: 2,
        size: 375_033,
        type: 'image/jpeg'
    }
}).AssertWebsite();