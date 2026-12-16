import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/product-categories.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const context = { exports: {}, require: () => ({}) };
vm.runInNewContext(outputText, context);
const categories = context.exports;

test("storefront uses customer-facing labels while preserving category slugs", () => {
	assert.deepEqual(
		Array.from(categories.PRODUCT_CATEGORY_DEFINITIONS, ({ slug, name }) => [slug, name]),
		[["plush", "Plush"], ["giant", "Ponyo XL"], ["home", "Soft home"]],
	);
});

test("legacy categories normalize to the three canonical storefront categories", () => {
	assert.equal(categories.normalizeProductCategorySlug("plush-toys"), "plush");
	assert.equal(categories.normalizeProductCategorySlug("oversized"), "giant");
	assert.equal(categories.normalizeProductCategorySlug("domina-xl"), "giant");
	assert.equal(categories.normalizeProductCategorySlug("ponyo-xl"), "giant");
	assert.equal(categories.normalizeProductCategorySlug("soft-furniture"), "home");
});

test("Ponyo XL classification uses the largest measured dimension at the 70 cm threshold", () => {
	const product = {
		categoryName: "Bunnies",
		categorySlug: "bunnies",
		productType: "Plush",
		tags: [],
	};
	assert.equal(categories.getProductCategorySlug({ ...product, dimensions: "Height 69 cm" }), "plush");
	assert.equal(categories.getProductCategorySlug({ ...product, dimensions: "Height 70 cm" }), "giant");
	assert.equal(categories.getProductCategorySlug({ ...product, dimensions: "Height 120 × Width 74 × Depth 58 cm" }), "giant");
	assert.equal(categories.getProductCategorySlug({ ...product, dimensions: "Height 69 × Width 72 × Depth 58 cm" }), "giant");
});

test("product classification prioritizes Home over size and legacy Giant tags", () => {
	assert.equal(categories.getProductCategorySlug({
		categoryName: "Bunnies",
		categorySlug: "bunnies",
		productType: "Plush",
		tags: [],
		size: "Giant",
	}), "giant");
	assert.equal(categories.getProductCategorySlug({
		categoryName: "Cats",
		categorySlug: "cats",
		productType: "Plush",
		tags: ["cat"],
	}), "plush");
	assert.equal(categories.getProductCategorySlug({
		categoryName: "Giant plush",
		categorySlug: "oversized",
		productType: "Giant Plush",
		tags: ["domina-xl"],
		size: "Giant",
	}), "giant");
	assert.equal(categories.getProductCategorySlug({
		categoryName: "Giant plush",
		categorySlug: "oversized",
		productType: "Giant Plush",
		tags: ["domina-xl"],
	}), "giant");
	assert.equal(categories.getProductCategorySlug({
		categoryName: "Soft Furniture",
		categorySlug: "soft-furniture",
		productType: "Giant Plush",
		tags: ["domina-xl"],
		size: "Giant",
	}), "home");
});