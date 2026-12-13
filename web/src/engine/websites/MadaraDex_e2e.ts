import { TestFixture } from '../../../test/WebsitesFixture';

// CASE: Continuous Images
new TestFixture({
    plugin: {
        id: 'madaradex',
        title: 'MadaraDex',
    },
    container: {
        url: 'https://madaradex.org/title/eleceed/',
        id: '/title/eleceed/',
        title: 'Eleceed',
    },
    child: {
        id: '/title/eleceed/chapter-350/',
        title: 'Chapter 350',
        timeout: 15000,
    },
    entry: {
        index: 0,
        size: 508_874,
        type: 'image/webp',
    },
}).AssertWebsite();

// CASE: Paginated Images
new TestFixture({
    plugin: {
        id: 'madaradex',
        title: 'MadaraDex',
    },
    container: {
        url: 'https://madaradex.org/title/parallel-paradise/',
        id: '/title/parallel-paradise/',
        title: 'Parallel Paradise',
    },
    child: {
        id: '/title/parallel-paradise/chapter-250/',
        title: 'Chapter 250',
        timeout: 15000,
    },
    entry: {
        index: 4,
        size: 530_758,
        type: 'image/webp',
    },
}).AssertWebsite();