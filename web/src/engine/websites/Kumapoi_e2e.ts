import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'kombatch',
        title: 'Kumapoi'
    },
    container: {
        url: 'https://kumapoi.cc/manga/a-turning-point',
        id: 'a-turning-point',
        title: 'A Turning Point'
    },
    child: {
        id: '57',
        title: 'Chapter 57',
    },
    entry: {
        index: 0,
        size: 133_399,
        type: 'image/jpeg'
    }
}).AssertWebsite();