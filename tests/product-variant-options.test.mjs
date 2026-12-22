import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const context = { exports: {} };
const source = readFileSync(new URL("../src/lib/product-variant-options.ts", import.meta.url), "utf8");
vm.runInNewContext(ts.transpileModule(source, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, context);
const {
	getProductOptionKind,
	getVariantOptionValue,
	groupProductVariantOptions,
	productColorFill,
	productVariantHasOption,
	visibleProductOptionGroups,
} = context.exports;

test("localized color and size option keys are classified consistently", () => {
	assert.equal(getProductOptionKind("Color"), "color");
	assert.equal(getProductOptionKind("色"), "color");
	assert.equal(getProductOptionKind("색상"), "color");
	assert.equal(getProductOptionKind("Size"), "size");
	assert.equal(getProductOptionKind("サイズ"), "size");
	assert.equal(getProductOptionKind("사이즈"), "size");
	assert.equal(getProductOptionKind("Material"), null);
});

test("single localized color and size options are hidden while real choices remain", () => {
	const groups = [
		["色", ["ゴールド"]],
		["サイズ", ["大きめ"]],
		["색상", ["금색"]],
		["사이즈", ["대형"]],
		["Material", ["Plush"]],
		["カラー", ["ゴールド", "ピンク"]],
	];
	const visible = visibleProductOptionGroups(groups);
	assert.deepEqual(JSON.parse(JSON.stringify(visible)), [
		["Material", ["Plush"]],
		["カラー", ["ゴールド", "ピンク"]],
	]);
});

test("mixed translated and fallback variant keys merge values and deduplicate equivalent colors and sizes", () => {
	const japaneseVariants = [
		{ options: { "色": "ゴールド", "サイズ": "大きめ" } },
		{ options: { Color: "Gold", Size: "Large" } },
		{ options: { Color: "Pink", Size: "Large" } },
	];
	const japaneseGroups = groupProductVariantOptions(japaneseVariants);
	assert.deepEqual(JSON.parse(JSON.stringify(japaneseGroups)), [
		["Color", ["ゴールド", "Pink"]],
		["Size", ["大きめ"]],
	]);
	assert.deepEqual(JSON.parse(JSON.stringify(visibleProductOptionGroups(japaneseGroups))), [
		["Color", ["ゴールド", "Pink"]],
	]);

	const koreanVariants = [
		{ options: { "색상": "금색", "사이즈": "대형" } },
		{ options: { Color: "Gold", Size: "Large" } },
		{ options: { Color: "분홍색", Size: "Large" } },
	];
	const koreanGroups = groupProductVariantOptions(koreanVariants);
	assert.deepEqual(JSON.parse(JSON.stringify(koreanGroups)), [
		["Color", ["금색", "분홍색"]],
		["Size", ["대형"]],
	]);
	assert.deepEqual(JSON.parse(JSON.stringify(visibleProductOptionGroups(koreanGroups))), [
		["Color", ["금색", "분홍색"]],
	]);
	assert.equal(getVariantOptionValue(japaneseVariants[0].options, "Color"), "ゴールド");
	assert.equal(getVariantOptionValue(japaneseVariants[1].options, "Color"), "Gold");
	assert.equal(productVariantHasOption(japaneseVariants[0].options, "Color", "Gold"), true);
	assert.equal(productVariantHasOption(koreanVariants[0].options, "Color", "금색"), true);
});

test("Japanese and Korean color values resolve to the same swatches as English", () => {
	assert.equal(productColorFill("Gold"), productColorFill("ゴールド"));
	assert.equal(productColorFill("Gold"), productColorFill("금색"));
	assert.equal(productColorFill("Pink and cream"), productColorFill("ピンクとクリーム色"));
	assert.equal(productColorFill("Pink and cream"), productColorFill("분홍색과 크림색"));
});
