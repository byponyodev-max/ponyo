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
	assert.deepEqual(sortProductsByOption(products, "relevance", "bunny", trending).map((product) => product.slug), ["b", "a", "c"]);
});

test("demo preview products receive distinct dates so date sorting changes their order", () => {
	const service = readFileSync(new URL("../src/services/product.service.ts", import.meta.url), "utf8");
	assert.match(service, /publishedAt: previewPublishedAt\(group, index\)/);
	assert.match(service, /const ageInDays = demoCatalogProductCount - catalogOrder - 1/);
});

test("Shop All banners include only the five active collections and preserve singular New Arrival routing", () => {
	const shop = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	const map = /const collectionImages: Record<string, string> = \{([\s\S]*?)\n\};/.exec(shop)?.[1];
	assert.ok(map);
	const keys = [...map.matchAll(/^\s*(?:"([^"]+)"|([a-z]+)):/gm)].map((match) => match[1] ?? match[2]);
	assert.deepEqual(keys, ["all", "plush", "giant", "home", "new-arrivals"]);
	assert.match(shop, /category === "new-arrival" \? "new-arrivals" : category/);
});
