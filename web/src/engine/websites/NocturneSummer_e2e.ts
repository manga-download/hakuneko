import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'nocturnesummer',
        title: 'Nocturne Summer'
    },
    container: {
        url: 'https://nocfsb.com/manga/luz-dourada-para-voce/',
        id: JSON.stringify({ post: '14610', slug: '/manga/luz-dourada-para-voce/' }),
        title: 'Luz dourada para você'
    },
    child: {
        id: '/manga/luz-dourada-para-voce/1o-temporada/capitulo-39/',
        title: 'Capítulo 39 - Fim',
        timeout: 20_000
    },
    entry: {
        index: 1,
        size: 238_432,
        type: 'image/webp'
    }
}).AssertWebsite();