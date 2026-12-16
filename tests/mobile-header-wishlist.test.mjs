import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const header = read("../src/components/layout/site-header.tsx");
const navigationSource = read("../src/lib/store-navigation.ts");
const navigationContext = { exports: {} };
vm.runInNewContext(ts.transpileModule(navigationSource, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, navigationContext);
const navigation = navigationContext.exports.STORE_NAVIGATION;

test("the shared menu exposes the requested seven top-level destinations and subcategories", () => {
	assert.deepEqual(
		Array.from(navigation, ({ id, title }) => [id, title]),
		[
			["new", "New"],
			["explore-all", "Explore all"],
			["plush", "Plush"],
			["ponyo-xl", "Ponyo XL"],
			["soft-home", "Soft home"],
			["makers", "Makers"],
			["gifts", "Gifts"],
		],
	);
	const children = (id) => Array.from(
		navigation.find((item) => item.id === id).children ?? [],
		({ title }) => title,
	);
	assert.deepEqual(children("plush"), ["Animals", "Characters", "Food & objects"]);
	assert.deepEqual(children("soft-home"), ["Cushions", "Chairs & sofas", "Beds", "Rugs", "Wall pieces"]);
	assert.deepEqual(children("makers"), ["All makers", "Featured maker", "Made to order"]);
	assert.deepEqual(children("gifts"), ["By price", "By occasion"]);
});

test("desktop and mobile headers consume the same menu data and expose globe and guest favorites", () => {
	assert.match(header, /STORE_NAVIGATION\.map\(\(entry\)/);
	assert.match(header, /<DesktopSiteNavigation/);
	assert.match(header, /STORE_NAVIGATION\.map\(\(item\)/);
	assert.match(header, /<LocalizationPicker compact \/>/);
	assert.match(header, /href="\/wishlist"/);
	assert.match(header, /mobile-tab-bar/);
	assert.match(header, /href="\/collections\/all" className=\{isAllRoute/);
	assert.match(header, /href="\/collections" className=\{isCategoryRoute/);
	assert.doesNotMatch(header, /className="mobile-menu-label"|className="mobile-help-links"/);
	assert.doesNotMatch(header, /campaign-announcement|MenuPreferences|collections\/all\?view=wishlist/);
});

test("Categories is a mobile directory while desktop directs shoppers to the shared menu", () => {
	const page = read("../src/app/collections/page.tsx");
	const styles = read("../src/app/store-navigation.css");
	assert.match(page, /STORE_NAVIGATION\.map/);
	assert.match(page, /collections-mobile-directory/);
	assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.collections-landing-page \.collections-landing\s*\{\s*display:\s*none;/);
	assert.match(styles, /\.collections-mobile-directory,\s*\.collections-desktop-note\s*\{\s*display:\s*none;/);
	assert.match(styles, /\.collections-desktop-note\s*\{[^}]*display:\s*block;/);
});

test("currency is derived from country and the preference panel only offers country and language", () => {
	const picker = read("../src/components/layout/localization-picker.tsx");
	const provider = read("../src/components/layout/localization-provider.tsx");
	assert.match(picker, /getRegionLocalization\(country\)\.currency/);
	assert.match(picker, /<PonyoSelect[\s\S]*?value=\{country\}/);
	assert.match(picker, /<PonyoSelect[\s\S]*?value=\{language\}/);
	assert.match(picker, /role="tablist"/);
	assert.match(picker, /role="tab"/);
	assert.match(picker, /Currency follows country:/);
	assert.doesNotMatch(picker, /setCurrency|value=\{currency\}/);
	assert.match(provider, /const currency = getRegionLocalization\(country\)\.currency/);
	assert.doesNotMatch(provider, /setCurrency/);
});

test("card and product-detail hearts use the existing guest wishlist store", () => {
	const card = read("../src/components/product/product-card.tsx");
	const gallery = read("../src/components/product/product-gallery.tsx");
	const wishlist = read("../src/lib/wishlist.ts");
	assert.match(card, /useWishlistHandles/);
	assert.match(card, /saveWishlist/);
	assert.match(card, /aria-pressed=\{isSaved\}/);
	assert.match(card, /onClick=\{toggleWishlist\}/);
	assert.match(gallery, /onClick=\{toggleWishlist\}/);
	assert.match(wishlist, /localStorage\.setItem\(wishlistStorageKey/);
	assert.doesNotMatch(card, /account|email/i);
});

test("the duplicate Shop route redirects to the canonical collection and wishlist", () => {
	const config = read("../next.config.ts");
	assert.match(config, /source: "\/shop", destination: "\/collections\/all"/);
	assert.match(config, /key: "view", value: "wishlist"[\s\S]*destination: "\/wishlist"/);
});
