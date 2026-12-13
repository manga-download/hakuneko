import { TestFixture } from '../../../test/WebsitesFixture';

const mangaName = encodeURI('少年的新星');

new TestFixture({
    plugin: {
        id: 'bakamh',
        title: 'MiwuMH',
    },
    container: {
        url: 'https://miwumh.com/manhwa/15085/',
        id: '/manhwa/15085/',
        title: '少年的新星',
    },
    child: {
        id: `/manhwa/${mangaName.toLowerCase()}/c-360/`,
        title: '第180话',
    },
    entry: {
        index: 0,
        size: 15_021,
        type: 'image/jpeg'
    }
}).AssertWebsite();