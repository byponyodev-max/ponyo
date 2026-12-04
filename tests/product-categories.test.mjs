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

test("storefront exposes only Plush, Giant, and Home", () => {
	assert.deepEqual(
		Array.from(categories.PRODUCT_CATEGORY_DEFINITIONS, ({ slug, name }) => [slug, name]),
		[["plush", "Plush"], ["giant", "Giant"], ["home", "Home"]],
	);
});

test("legacy categories normalize to the three canonical storefront categories", () => {
	assert.equal(categories.normalizeProductCategorySlug("plush-toys"), "plush");
	assert.equal(categories.normalizeProductCategorySlug("oversized"), "giant");
	assert.equal(categories.normalizeProductCategorySlug("domina-xl"), "giant");
	assert.equal(categories.normalizeProductCategorySlug("soft-furniture"), "home");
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
		categoryName: "Soft Furniture",
		categorySlug: "soft-furniture",
		productType: "Giant Plush",
		tags: ["domina-xl"],
		size: "Giant",
	}), "home");
});