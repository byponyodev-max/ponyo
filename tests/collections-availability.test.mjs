import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

function load(path, mocks = {}) {
	const source = ts.transpileModule(read(path), {
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022,
			jsx: ts.JsxEmit.ReactJSX,
		},
	}).outputText;
	const context = {
		exports: {},
		require: (id) => (id in mocks ? mocks[id] : require(id)),
	};
	vm.runInNewContext(source, context);
	return context.exports;
}

test("collections omit Just Landed and cap destination-unavailable products at six", () => {
	const jsx = (type, props) => ({ type, props });
	const shipping = load("../src/lib/product-shipping.ts", {
		"@/lib/storefront-features": {
			storefrontFeatures: { productReservations: true },
		},
	});
	const { CollectionsAvailabilitySections } = load(
		"../src/components/collections/collections-availability-sections.tsx",
		{
			"react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
			"next/link": { default: "Link" },
			"@/components/product/product-grid": { ProductGrid: "ProductGrid" },
			"@/components/layout/localization-provider": {
				useLocalization: () => ({ country: "KR", t: (_, fallback) => fallback }),
			},
			"@/lib/product-shipping": shipping,
		},
	);
	const product = (id, country, availability = "available") => ({
		id,
		availability,
		availabilityStatus: availability === "unavailable" ? "Coming Soon" : "Available",
		shippingCountries: country ? [country] : null,
	});
	const tree = CollectionsAvailabilitySections({
		products: [
			product("coming-soon", "KR", "unavailable"),
			...Array.from({ length: 7 }, (_, index) => product(`jp-${index}`, "JP")),
			product("unknown", null),
		],
	});
	const find = (node, predicate) => {
		if (Array.isArray(node)) {
			for (const item of node) {
				const found = find(item, predicate);
				if (found) return found;
			}
			return undefined;
		}
		if (!node || typeof node !== "object") return undefined;
		if (predicate(node)) return node;
		return find(node.props?.children, predicate);
	};
	const unavailableSection = find(tree, (node) => node.type === "section" && node.props["aria-labelledby"] === "collections-unavailable-title");
	const unavailableGrid = find(unavailableSection, (node) => node.type === "ProductGrid");

	assert.equal(find(tree, (node) => node.type === "section" && node.props["aria-labelledby"] === "collections-arrivals-title"), undefined);
	assert.deepEqual(Array.from(unavailableGrid.props.products, ({ id }) => id), [
		"coming-soon", "jp-0", "jp-1", "jp-2", "jp-3", "jp-4",
	]);
	assert.equal(unavailableGrid.props.products.length, 6);
});

test("the Categories route reuses navigation data and stays mobile-only", () => {
	const page = read("../src/app/collections/page.tsx");
	const shopPage = read("../src/app/shop/page.tsx");
	const styles = read("../src/app/store-navigation.css");
	assert.match(page, /STORE_NAVIGATION\.map/);
	assert.match(page, /collections-mobile-directory/);
	assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.collections-landing-page \.collections-landing\s*\{\s*display:\s*none;/);
	assert.match(shopPage, /first\(query\.delivery\) === "unavailable"/);
	assert.doesNotMatch(shopPage, /CollectionsAvailabilitySections|unavailableCategoryProducts/);
});

test("shop collections use the active destination, preserve unavailable mode, and localize its copy", () => {
	const shopPage = read("../src/app/shop/page.tsx");
	const translations = load("../src/locales/app-translations.ts").appTranslations;
	assert.match(shopPage, /resolveRegionCountry\(/);
	assert.match(shopPage, /first\(query\.delivery\) === "unavailable"/);
	assert.match(shopPage, /filterProductsByCountryAvailability\(products, country, deliveryMode\)\.filter/);
	assert.match(shopPage, /\{sorted\.length > 0 && <ProductGrid products=\{sorted\} fillSlots fillColumns=\{\[2, 3, 6, 6\]\} \/>}/);
	assert.match(shopPage, /sorted\.length === 0 && <div className="empty-collection"/);
	assert.match(shopPage, /deliveryMode === "unavailable"[\s\S]*t\("collections\.delivery_unavailable\.title"\)/);
	assert.match(shopPage, /delivery: deliveryMode/);
	for (const locale of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of [
			"collections.delivery_unavailable.eyebrow",
			"collections.delivery_unavailable.title",
			"collections.delivery_unavailable.description",
			"collections.delivery_unavailable.see_all",
			"collections.delivery_unavailable.all_description",
		]) {
			assert.ok(translations[locale]?.[key]?.trim(), `${locale} is missing ${key}`);
		}
	}
});
