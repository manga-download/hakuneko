import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'animesama',
        title: 'Anime-Sama'
    },
    container: {
        url: 'https://anime-sama.to/catalogue/alice-in-borderland/',
        id: '/catalogue/alice-in-borderland/',
        title: 'Alice in Borderland'
    },
    child: {
        id: '81',
        title: 'Chapitre 81'
    },
    entry: {
        index: 0,
        size: 488_240,
        type: 'image/jpeg'
    }
}).AssertWebsite();