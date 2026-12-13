import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'toonkor',
        title: 'Toonkor'
    },
    container: {
        url: 'https://015.toonkor.net/허니-트러블',
        id: encodeURI('/허니-트러블'),
        title: '허니 트러블'
    },
    child: {
        id: '/허니_트러블_31화.html',
        title: '31화'
    },
    entry: {
        index: 0,
        size: 39_794,
        type: 'image/jpeg'
    }
}).AssertWebsite();