import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sortProductsByOption } from "../src/lib/product-sort.mjs";

const products = [
	{ slug: "c", name: "Cuddle Cat", priceAmount: 30, publishedAt: "2026-03-01" },
	{ slug: "a", name: "Amber Bear", priceAmount: 10, publishedAt: "2026-01-01" },
	{ slug: "b", name: "Bunny Bloom", priceAmount: 20, publishedAt: "2026-02-01" },
];

test("shop sort options order products by price, title, date, and search relevance", () => {
	const trending = new Set();
	assert.deepEqual(sortProductsByOption(products, "price-ascending", "", trending).map((product) => product.slug), ["a", "b", "c"]);
	assert.deepEqual(sortProductsByOption(products, "price-descending", "", trending).map((product) => product.slug), ["c", "b", "a"]);
	assert.deepEqual(sortProductsByOption(products, "title-descending", "", trending).map((product) => product.slug), ["c", "b", "a"]);
	assert.deepEqual(sortProductsByOption(products, "created-ascending", "", trending).map((product) => product.slug), ["a", "b", "c"]);
	assert.deepEqual(sortProductsByOption(products, "created-descending", "", trending).map((product) => product.slug), ["c", "b", "a"]);
	assert.deepEqual(sortProductsByOption(products, "best-selling", "", trending).map((product) => product.slug), ["c", "b", "a"]);
	assert.deepEqual(sortProductsByOption(products, "featured", "", trending).map((product) => product.slug), ["a", "b", "c"]);
	assert.deepEqual(sortProductsByOption(products, "relevance", "bunny", trending).map((product) => product.slug), ["b", "a", "c"]);
});

test("collection pages default to the Recommended sort", () => {
	const shop = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	const sortSelect = readFileSync(new URL("../src/components/product/sort-select.tsx", import.meta.url), "utf8");
	assert.match(shop, /first\(query\.sort_by\) \?\? \(isNewArrivals \? "created-descending" : "featured"\)/);
	assert.match(sortSelect, /value: "featured", key: "shop\.sort\.featured", label: "Recommended"/);
});

test("desktop navigation dropdowns stack above collection sort controls", () => {
	const themeStyles = readFileSync(new URL("../src/app/theme-parity.css", import.meta.url), "utf8");
	const collectionStyles = readFileSync(new URL("../src/app/collection-theme.css", import.meta.url), "utf8");
	const headerZIndex = Number(/\.store-header\s*\{[^}]*z-index:\s*(\d+)/s.exec(themeStyles)?.[1]);
	const sortZIndex = Number(/\.sort-select-form\s*\{[^}]*z-index:\s*(\d+)/s.exec(collectionStyles)?.[1]);
	assert.ok(headerZIndex > sortZIndex, `header ${headerZIndex} must stack above sort controls ${sortZIndex}`);
});

test("demo preview products receive distinct dates so date sorting changes their order", () => {
	const service = readFileSync(new URL("../src/services/product.service.ts", import.meta.url), "utf8");
	assert.match(service, /publishedAt: previewPublishedAt\(group, index\)/);
	assert.match(service, /const ageInDays = demoCatalogProductCount - catalogOrder - 1/);
});

test("Shop All omits intro artwork and still recognizes singular New Arrival routes", () => {
	const shop = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	assert.doesNotMatch(shop, /collection-heading-image|collectionImages|collectionImage\(/);
	assert.match(shop, /const isNewArrivals = \["new-arrival", "new-arrivals"\]\.includes\(requestedCategory\.toLowerCase\(\)\)/);
});
