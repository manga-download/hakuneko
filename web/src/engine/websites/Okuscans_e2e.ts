import { TestFixture } from '../../../test/WebsitesFixture';

new TestFixture({
    plugin: {
        id: 'okuscans',
        title: 'Okuscans',
    },
    container: {
        url: 'https://okuscans.com/seri/black-clover',
        id: 'black-clover',
        title: 'Black Clover'
    },
    child: {
        id: '192',
        title: 'Chapter 192'
    },
    entry: {
        index: 2,
        size: 812_602,
        type: 'image/png'
    }
}).AssertWebsite();