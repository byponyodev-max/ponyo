import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

function compile(sourcePath, context) {
	const source = readFileSync(new URL(sourcePath, import.meta.url), "utf8");
	const { outputText } = ts.transpileModule(source, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	});
	vm.runInNewContext(outputText, context);
	return context.exports;
}

function loadPreviewCatalog() {
	const productService = compile("../src/services/product.service.ts", {
		exports: {},
		require: (id) => {
			if (id === "@/services/ponyo-api.client") {
				return { PONYO_API_BASE_URL: "", ponyoApi: {} };
			}
			if (id === "@/lib/localization-options") {
				return { productTranslationLocale: (locale) => locale === "ja" || locale === "ko" ? locale : "en" };
			}
			if (id === "../../backend/app/demo_products.json") {
				return {
					default: JSON.parse(readFileSync(new URL("../backend/app/demo_products.json", import.meta.url), "utf8")),
				};
			}
			throw new Error(`Unexpected dependency: ${id}`);
		},
	});
	const translationCatalog = compile("../src/services/preview-product-translations.ts", {
		exports: {},
		require: () => ({}),
	});
	return { productService, translationCatalog };
}

function loadProductsRoute({ apiBase = "", requestLocale = "en", translations = async () => ({}) } = {}) {
	const { productService, translationCatalog } = loadPreviewCatalog();
	const productCategories = compile("../src/lib/product-categories.ts", { exports: {}, require: () => ({}) });
	const translationRequests = [];
	const service = compile("../src/services/localized-products.server.ts", {
		exports: {},
		require: (id) => {
			if (id === "server-only") return {};
			if (id === "next-intl/server") return { getLocale: async () => requestLocale };
			if (id === "@/services/product.service") return productService;
			if (id === "@/services/ponyo-api.client") return { PONYO_API_BASE_URL: apiBase };
			if (id === "@/lib/product-categories") return productCategories;
			if (id === "@/services/preview-product-translations") return translationCatalog;
			if (id === "@/services/app-translations.server") {
				return {
					requestAppTranslations: async (locale, entries) => {
						translationRequests.push({ locale, entries });
						return translations(locale, entries);
					},
				};
			}
			throw new Error(`Unexpected dependency: ${id}`);
		},
	});
	const route = compile("../src/app/api/products/route.ts", {
		exports: {},
		URL,
		URLSearchParams,
		require: (id) => {
			if (id === "next/server") {
				return {
					NextResponse: {
						json: (payload) => new Response(JSON.stringify(payload), {
							headers: { "Content-Type": "application/json" },
						}),
					},
				};
			}
			if (id === "@/services/localized-products.server") return service;
			throw new Error(`Unexpected dependency: ${id}`);
		},
	});
	return { ...route, productCategories, productService, translationCatalog, translationRequests, localizationService: service };
}

test("preview product localization follows the resolved request locale without a language cookie", async () => {
	for (const locale of ["ja", "ko"]) {
		const localized = loadProductsRoute({
			requestLocale: locale,
			translations: async (requestedLocale, entries) => {
				assert.equal(requestedLocale, locale);
				return Object.fromEntries(entries.map(({ key, text }) => [key, `${locale}: ${text}`]));
			},
		});
		await localized.localizationService.getLocalizedProducts();
		assert.ok(localized.translationRequests.length > 0);
		assert.ok(localized.translationRequests.every(({ locale: requestedLocale }) => requestedLocale === locale));
	}
});

test("reviewed preview translations take precedence over automatic translations", async () => {
	for (const locale of ["ja", "ko"]) {
		const cachedKey = `preview.product.bluebell-penguin.name`;
		const cachedName = `cached ${locale} Bluebell Penguin`;
		const translationCache = new Map([[`${locale}:${cachedKey}`, cachedName]]);
		let providerCalls = 0;
		const mockedProvider = async (requestedLocale, entries) => {
			providerCalls += 1;
			assert.equal(requestedLocale, locale);
			return Object.fromEntries(entries.map((entry) => [entry.key, `${locale} automatic: ${entry.text}`]));
		};
		const service = loadProductsRoute({
			translations: async (requestedLocale, entries) => {
				assert.equal(requestedLocale, locale);
				const result = {};
				const misses = [];
				for (const entry of entries) {
					const cached = translationCache.get(`${locale}:${entry.key}`);
					if (cached) result[entry.key] = cached;
					else misses.push(entry);
				}
				if (misses.length > 0) {
					Object.assign(result, await mockedProvider(requestedLocale, misses));
				}
				return result;
			},
		});
		const response = await service.GET(new Request(`http://localhost/api/products?locale=${locale}`));
		const payload = await response.json();
		const sourceProducts = service.productService.storefrontPreviewProducts;

		assert.equal(response.status, 200);
		assert.equal(payload.data.length, sourceProducts?.length);
		assert.ok(service.translationRequests.length > 0);
		assert.ok(service.translationRequests.every((batch) => batch.locale === locale && batch.entries.length <= 24));

		for (const source of sourceProducts) {
			const localized = payload.data.find((product) => product.id === source.id);
			const reviewed = service.translationCatalog.reviewedPreviewTranslations[locale][source.slug];
			const categorySlug = service.productCategories.getProductCategorySlug(source);
			const categoryName = service.productCategories.PRODUCT_CATEGORY_DEFINITIONS.find((category) => category.slug === categorySlug).name;
			assert.ok(localized, `missing preview product ${source.slug}`);
			assert.equal(localized.categoryName, categoryName);
			assert.equal(localized.categorySlug, categorySlug);
			for (const field of service.translationCatalog.previewTranslatableFields) {
				const sourceValue = source[field];
				if (typeof sourceValue !== "string" || !sourceValue) continue;
				const key = `preview.product.${source.slug}.${field}`;
				const automatic = `${locale} automatic: ${sourceValue}`;
				assert.equal(
					localized[field],
					reviewed?.[field] || translationCache.get(`${locale}:${key}`) || automatic,
					`${locale} did not localize ${source.slug}.${field}`,
				);
			}

			for (const [index, image] of (source.galleryImages ?? []).entries()) {
				const galleryKey = `preview.product.${source.slug}.gallery.${index}.alt`;
				assert.equal(
					localized.galleryImages[index].alt,
					reviewed?.imageAlt || translationCache.get(`${locale}:${galleryKey}`) || `${locale} automatic: ${image.alt}`,
					`${locale} did not localize ${source.slug}.galleryImages[${index}].alt`,
				);
				assert.equal(typeof image.alt, "string");
			}

			for (const field of ["id", "sku", "slug", "supplierName", "makerName", "brandName", "priceAmount", "currency", "availability", "availabilityStatus"]) {
				assert.deepEqual(localized[field], source[field], `${field} changed for ${source.slug}`);
			}
		}

		const cachedProduct = payload.data.find((product) => product.slug === "bluebell-penguin");
		assert.equal(
			cachedProduct.name,
			service.translationCatalog.reviewedPreviewTranslations[locale]["bluebell-penguin"].name,
		);
		assert.equal(cachedProduct.description, service.translationCatalog.reviewedPreviewTranslations[locale]["bluebell-penguin"].description);
		assert.ok(providerCalls > 0, "the mocked provider should handle cache misses");
	}
});

test("the products API searches localized Japanese and Korean product text", async () => {
	const service = loadProductsRoute();

	for (const [locale, query] of [["ja", "ペンギン"], ["ko", "펭귄"]]) {
		const params = new URLSearchParams({ locale, q: query, limit: "100" });
		const response = await service.GET(new Request(`http://localhost/api/products?${params}`));
		const payload = await response.json();

		assert.equal(response.status, 200);
		assert.ok(payload.data.length > 0, `expected localized results for ${locale}`);
		assert.ok(payload.data.every((product) => `${product.name} ${product.description} ${product.categoryName}`.includes(query)));
	}
});

test("generated product specs remain complete and localized when automatic translation is unavailable", async () => {
	for (const locale of ["ja", "ko"]) {
		const service = loadProductsRoute();
		const response = await service.GET(new Request(`http://localhost/api/products?locale=${locale}`));
		const payload = await response.json();
		assert.equal(response.status, 200);
		assert.equal(payload.data.length, service.productService.storefrontPreviewProducts.length);
		for (const source of service.productService.storefrontPreviewProducts) {
			const localized = payload.data.find((product) => product.id === source.id);
			assert.ok(source.dimensions && source.materials);
			assert.ok(source.weightGrams > 0 && source.editionCount > 0 && source.estimatedDeliveryDate);
			assert.notEqual(localized.dimensions, source.dimensions, `${locale} dimensions missing for ${source.slug}`);
			assert.notEqual(localized.materials, source.materials, `${locale} materials missing for ${source.slug}`);
		}
	}
});

test("English preview data stays unchanged and configured backend products bypass preview translations", async () => {
	const englishService = loadProductsRoute();
	const englishResponse = await englishService.GET(new Request("http://localhost/api/products?locale=en"));
	const english = await englishResponse.json();
	assert.equal(english.data.length, englishService.productService.storefrontPreviewProducts.length);
	for (const source of englishService.productService.storefrontPreviewProducts) {
		const routeProduct = english.data.find((product) => product.id === source.id);
		assert.ok(routeProduct);
		for (const [field, value] of Object.entries(source)) {
			if (["categoryId", "categoryName", "categorySlug"].includes(field)) continue;
			assert.equal(JSON.stringify(routeProduct[field]), JSON.stringify(value), `${field} changed for ${source.slug}`);
		}
		const categorySlug = englishService.productCategories.getProductCategorySlug(source);
		const categoryName = englishService.productCategories.PRODUCT_CATEGORY_DEFINITIONS.find((category) => category.slug === categorySlug).name;
		assert.equal(routeProduct.categoryId, categorySlug);
		assert.equal(routeProduct.categorySlug, categorySlug);
		assert.equal(routeProduct.categoryName, categoryName);
	}
	assert.equal(englishService.translationRequests.length, 0);

	const backendProduct = {
		...englishService.productService.storefrontPreviewProducts[0],
		name: "DB localized product",
	};
	const context = {
		exports: {},
		require: (id) => {
			if (id === "server-only") return {};
			if (id === "next-intl/server") return { getLocale: async () => "en" };
			if (id === "@/services/product.service") {
				return {
					getProducts: async (_query, locale) => {
						assert.equal(locale, "ko");
						return [backendProduct];
					},
					getProductById: async () => backendProduct,
				};
			}
			if (id === "@/lib/product-categories") return englishService.productCategories;
			if (id === "@/services/ponyo-api.client") return { PONYO_API_BASE_URL: "https://api.example.test" };
			if (id === "@/services/preview-product-translations") {
				return englishService.translationCatalog;
			}
			if (id === "@/services/app-translations.server") {
				return { requestAppTranslations: async () => assert.fail("backend products use ProductTranslation") };
			}
			throw new Error(`Unexpected dependency: ${id}`);
		},
	};
	const service = compile("../src/services/localized-products.server.ts", context);
	const products = await service.getLocalizedProducts("", "ko");
	assert.equal(products[0].name, "DB localized product");
});
