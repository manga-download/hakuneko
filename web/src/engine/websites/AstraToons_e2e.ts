import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'astratoons',
        title: 'AstraToons'
    },
    container: {
        url: 'https://astratoons.com/o-neto-genial-do-rei-dos-agiotas/',
        id: '/o-neto-genial-do-rei-dos-agiotas/',
        title: 'O Neto Genial do Rei dos Agiotas',
        timeout: 10_000
    },
    child: {
        id: '/manga/o-neto-genial-do-rei-dos-agiotas/capitulo/73/',
        title: 'Capítulo 73'
    },
    entry: {
        index: 1,
        size: 1_604_336,
        type: 'image/jpeg'
    }
}).AssertWebsite();