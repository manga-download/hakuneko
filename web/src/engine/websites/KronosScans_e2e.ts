import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'kronosscans',
        title: 'Kronos Scans',
    },
    container: {
        url: 'https://kronosscans.com/tr/seri/tembel-hukumdarin-destani',
        id: '/tr/seri/tembel-hukumdarin-destani',
        title: 'Tembel Hükümdarın Destanı'
    },
    child: {
        id: '/tr/seri/tembel-hukumdarin-destani/bolum/75',
        title: 'Bölüm 75'
    },
    entry: {
        index: 2,
        size: 181_970,
        type: 'image/webp'
    }
}).AssertWebsite();