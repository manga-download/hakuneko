import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'padlizsanfansub',
        title: 'Padlizsanfansub',
    }, /* everything is behind login, nothing to test here
    container: {
        url: 'https://padlizsanfansub.hu/chapters.html?slug=adam-s-sweet-agony',
        id: 'adam-s-sweet-agony',
        title: 'Adam’s Sweet Agony'
    },
    child: {
        id: 'CH1',
        title: 'CH1'
    },
    entry: {
        index: 0,
        size: 45.849,
        type: 'image/jpeg'
    }*/
}).AssertWebsite();