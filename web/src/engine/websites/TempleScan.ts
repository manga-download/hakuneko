import { Tags } from '../Tags';
import icon from './TempleScan.webp';
import { type Chapter, DecoratableMangaScraper, Page } from '../providers/MangaPlugin';
import * as Common from './decorators/Common';
import { FetchWindowPreloadScript } from '../platform/FetchProvider';

@Common.MangaCSS<HTMLMetaElement>(/^{origin}\/comic\/[^/]+$/, 'head meta[property="og:title"]')
@Common.MangasMultiPageCSS('div.grid div.w-full > a:has(h2)', Common.PatternLinkGenerator('/comics?page={page}'))
@Common.ChaptersSinglePageCSS<HTMLAnchorElement>('ul#chapter-list li a', undefined, anchor => ({
    id: anchor.pathname,
    title: anchor.querySelector('span.truncate').textContent.trim()
}))
@Common.ImageAjax(true)
export default class extends DecoratableMangaScraper {

    private readonly apiURL = 'https://api.templetoons.com/api/';

    public constructor() {
        super('templescan', 'TempleScan', 'https://templecomic.com', Tags.Media.Manga, Tags.Media.Manhwa, Tags.Media.Manhua, Tags.Language.English, Tags.Source.Scanlator);
    }

    public override get Icon() {
        return icon;
    }

    public override async FetchPages(chapter: Chapter): Promise<Page[]> {
        const data = await FetchWindowPreloadScript<string[]>(new Request(new URL(chapter.Identifier, this.URI)), ` 
			(() => {

				function concealConstructor(obj, key, constructHandler) {
					const original = obj[key];

					function toString() {
						return 'function ' + (original.name || key) + '() { [native code] }';
					}
					Object.defineProperty(toString, 'toString', {
						value: toString,
						writable: false,
						enumerable: false
					});
					Object.defineProperty(toString, 'prototype', {
						value: undefined,
						writable: false,
						enumerable: false
					});

					obj[key] = new Proxy(original, {
						get(target, prop, receiver) {
							if (prop === 'toString') return toString;
							const value = Reflect.get(target, prop, receiver);
							return typeof value === 'function' ? value.bind(target) : value;
						},
						construct(target, args, newTarget) {
							return constructHandler(target, args, newTarget);
						}
					});
				}

				concealConstructor(window, 'IntersectionObserver', (target, args, newTarget) => {
					const callback = args[0];
					const options = args[1];
					const elements = new Set();

					const nativeObserver = Reflect.construct(target, args, newTarget);
					const customInstance = {
						observe(element) {
							const isTargetDiv = element && element.tagName === 'DIV' && element.classList.contains('protected-content');

							if (isTargetDiv) {
								elements.add(element);

								setTimeout(() => {
									if (elements.has(element)) {
										callback([{
											target: element,
											isIntersecting: true,
											intersectionRatio: 1,
											boundingClientRect: element.getBoundingClientRect ? element.getBoundingClientRect() : {},
											intersectionRect: element.getBoundingClientRect ? element.getBoundingClientRect() : {},
											rootBounds: options && options.root ? options.root.getBoundingClientRect() : null,
											time: performance.now()
										}], proxyInstance);
									}
								}, 0);
							} else {
								nativeObserver.observe(element);
							}
						},

						unobserve(element) {
							elements.delete(element);
							nativeObserver.unobserve(element);
						},

						disconnect() {
							elements.clear();
							nativeObserver.disconnect();
						},

						get root() {
							return nativeObserver.root;
						},
						get rootMargin() {
							return nativeObserver.rootMargin;
						},
						get thresholds() {
							return nativeObserver.thresholds;
						}
					};

					// Proxy the instance to forward any other methods/properties and preserve prototype chain
					const proxyInstance = new Proxy(customInstance, {
						get(targetObj, prop, receiver) {
							if (prop in targetObj) {
								const val = Reflect.get(targetObj, prop, receiver);
								return typeof val === 'function' ? val.bind(targetObj) : val;
							}
							const val = Reflect.get(nativeObserver, prop, receiver);
							return typeof val === 'function' ? val.bind(nativeObserver) : val;
						},
						getPrototypeOf() {
							return target.prototype;
						}
					});

					return proxyInstance;
				});
			})();

        `, `
        new Promise(resolve => {
            const intervalId = setInterval(() => {
            const divs = [...document.querySelectorAll('div.protected-content div.protected-content')];

           const sources = divs.map(div => {
                const img = div.querySelector('img');
                return img ? img.src : '';
            });

            // Check if all images are loaded
            if (!sources.some(src => src === '')) {
                clearInterval(intervalId);
                resolve(sources);
            }
        }, 200);
       })`, 1500);
        return data.map(src => new Page(this, chapter, new URL(src, this.URI)));
    }
}