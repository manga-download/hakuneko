import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'timelesstoons',
        title: 'Timeless Toons'
    },
    container: {
        url: 'https://timelesstoons.net/office-no-host-sama',
        id: '/office-no-host-sama',
        title: 'Office no Host-sama'
    },
    child: {
        id: '/office-no-host-sama-chapter-1',
        title: 'Chapter 1',
    },
    entry: {
        index: 1,
        size: 65_122,
        type: 'image/avif'
    }
}).AssertWebsite();