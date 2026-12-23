import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

function load(path, modules = {}) {
	const context = {
		exports: {},
		Intl,
		require: (specifier) => {
			if (!(specifier in modules)) throw new Error(`Unexpected module: ${specifier}`);
			return modules[specifier];
		},
	};
	vm.runInNewContext(
		ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
			compilerOptions: {
				module: ts.ModuleKind.CommonJS,
				target: ts.ScriptTarget.ES2022,
			},
		}).outputText,
		context,
	);
	return context.exports;
}
const { regionName, currencyName } = load("../src/lib/localization-options.ts");
const productCategories = load("../src/lib/product-categories.ts");
const { uniqueProducts, selectDistinctHomepageShelves, selectFeaturedMaker } = load(
	"../src/lib/featured-products.ts",
	{ "@/lib/product-categories": productCategories },
);
const { formatCurrencyBudget, getCurrencyBudgetProfile } = load(
	"../src/lib/budget-by-currency.ts",
);

test("Japanese and Korean country/currency labels use native scripts", () => {
	assert.equal(regionName("JP", "ja", "Japan"), "日本");
	assert.equal(regionName("JP", "ko", "Japan"), "일본");
	assert.match(regionName("KR", "ko", "South Korea"), /대한민국|한국/);
	assert.match(currencyName("JPY", "ja", "Japanese Yen"), /円/);
	for (const locale of ["en", "es", "id", "ja", "ko", "zh-CN"]) {
		assert.ok(regionName("JP", locale, "Japan"));
		assert.ok(currencyName("JPY", locale, "Japanese Yen"));
	}
});

test("shop-by-budget uses round country prices and JPY filter thresholds", () => {
	const korea = getCurrencyBudgetProfile("KRW");
	assert.deepEqual(
		[korea.underMax, korea.middleMax, korea.overMin],
		[150000, 250000, 500000],
	);
	assert.deepEqual(
		[
			korea.catalogPriceJPY.underMax,
			korea.catalogPriceJPY.middleMax,
			korea.catalogPriceJPY.overMin,
		],
		[18000, 30000, 60000],
	);
	assert.equal(formatCurrencyBudget("KRW", korea.underMax), "₩150,000");
	assert.equal(
		formatCurrencyBudget("JPY", getCurrencyBudgetProfile("JPY").underMax),
		"￥20,000",
	);
	assert.equal(getCurrencyBudgetProfile("unknown").currency, "JPY");
});

test("rare preview keeps at most three distinct product identities and slugs", () => {
	const products = [
		{ id: "a", slug: "bunny" },
		{ id: "a", slug: "bunny-xl" },
		{ id: "b", slug: "bunny" },
		{ id: "c", slug: "bear" },
		{ id: "d", slug: "cat" },
		{ id: "e", slug: "fox" },
	];
	const preview = uniqueProducts(products).slice(0, 3);
	assert.deepEqual(
		Array.from(preview, (p) => p.id),
		["a", "c", "d"],
	);
	assert.equal(products.length, 6);
});

test("homepage shelves use six distinct product picks without sales data", () => {
	const products = ["plush", "giant", "home"].flatMap((category) =>
		Array.from({ length: 10 }, (_, index) => ({
			id: `${category}-${index}`,
			slug: `${category}-${index}`,
			tags: category === "giant" ? ["giant"] : [],
			sizeTier: category === "giant" ? "XL" : "Medium",
			size: category === "giant" ? "XL" : "Medium",
			productType: category === "home" ? "Character Cushion" : "Plush",
			categoryName: category === "home" ? "Home" : category === "giant" ? "Giant Plush" : "Plush",
			categorySlug: category,
		})),
	);
	const shelves = selectDistinctHomepageShelves(products);
	const selectedIds = [
		...shelves.newDiscoveries,
		...shelves.bestSellers,
		...shelves.giantPlush,
	].map(({ id }) => id);

	assert.equal(shelves.newDiscoveries.length, 6);
	assert.equal(shelves.bestSellers.length, 6);
	assert.equal(shelves.giantPlush.length, 6);
	assert.equal(new Set(selectedIds).size, 18);
	assert.ok(shelves.giantPlush.every((product) => productCategories.getProductCategorySlug(product) === "giant"));
	assert.ok(shelves.newDiscoveries.every((product) => productCategories.getProductCategorySlug(product) !== "giant"));
});

test("homepage maker spotlight rotates once per UTC day", () => {
	const makers = ["amber", "bluebell", "cloud"];
	const products = makers.flatMap((maker) =>
		Array.from({ length: 3 }, (_, index) => ({
			id: `${maker}-${index}`,
			slug: `${maker}-${index}`,
			makerSlug: maker,
			makerName: maker,
			makerStory: `${maker} story`,
			makerLocation: "Ponyo studio",
		})),
	);

	const dayOne = selectFeaturedMaker(products, new Date("2026-12-23T00:00:00Z"));
	const dayTwo = selectFeaturedMaker(products, new Date("2026-12-24T00:00:00Z"));
	assert.ok(dayOne);
	assert.ok(dayTwo);
	assert.notEqual(dayOne.slug, dayTwo.slug);
	assert.equal(dayOne.products.length, 3);
	assert.equal(dayOne.story, `${dayOne.slug} story`);
});

test("delivery trigger has no country flag and reviewed translations outrank automation", () => {
	const banner = readFileSync(
		new URL(
			"../src/components/layout/delivery-region-banner.tsx",
			import.meta.url,
		),
		"utf8",
	);
	assert.ok(
		!banner
			.split("delivery-region-trigger")[1]
			.split("</button>")[0]
			.includes("selectedCountry.flag"),
	);
	const provider = readFileSync(
		new URL(
			"../src/components/layout/localization-provider.tsx",
			import.meta.url,
		),
		"utf8",
	);
	assert.ok(provider.includes("const intlTranslate = useTranslations()"));
	assert.ok(provider.includes("if (intlTranslate.has(key)) return intlTranslate(key, values)"));
});
