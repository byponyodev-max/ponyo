import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const header = read("../src/components/layout/site-header.tsx");
const navigationSource = read("../src/lib/store-navigation.ts");
const animalsContext = { exports: {} };
vm.runInNewContext(ts.transpileModule(read("../src/lib/product-animals.ts"), {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, animalsContext);
const navigationContext = { exports: {} };
vm.runInNewContext(ts.transpileModule(navigationSource, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, {
	...navigationContext,
	URLSearchParams,
	require: (specifier) => {
		assert.equal(specifier, "@/lib/product-animals");
		return animalsContext.exports;
	},
});
const navigation = navigationContext.exports.STORE_NAVIGATION;
const isStoreNavigationLinkCurrent = navigationContext.exports.isStoreNavigationLinkCurrent;
const isStoreNavigationItemCurrent = navigationContext.exports.isStoreNavigationItemCurrent;

test("the shared menu exposes the requested eight top-level destinations and subcategories", () => {
	assert.deepEqual(
		Array.from(navigation, ({ id, title }) => [id, title]),
		[
			["new", "New"],
			["explore-all", "Explore all"],
			["plush", "Plush"],
			["ponyo-xl", "Ponyo XL"],
			["soft-home", "Soft home"],
			["animals", "Animals"],
			["makers", "Makers"],
			["gifts", "Gifts"],
		],
	);
	const children = (id) => Array.from(
		navigation.find((item) => item.id === id).children ?? [],
		({ title }) => title,
	);
	assert.deepEqual(children("plush"), ["Animals", "Characters", "Food & objects"]);
	assert.ok(navigation.some((item) => item.id === "animals"), "Animals remains a highlighted top-level section");
	assert.deepEqual(children("soft-home"), ["Cushions", "Chairs & sofas", "Beds", "Rugs", "Wall pieces"]);
	assert.deepEqual(children("makers"), ["All makers", "Featured maker", "Maker services"]);
	assert.deepEqual(children("gifts"), ["By price", "By occasion"]);
	const animalLinks = navigation.find((item) => item.id === "animals").children;
	assert.deepEqual(Array.from(animalLinks, ({ title }) => title), ["Bears", "Bunnies", "Cats", "Dogs", "Foxes", "Pandas", "Penguins"]);
	assert.ok(Array.from(animalLinks, ({ image }) => image).every((image) => (
		typeof image === "string" && existsSync(new URL(`../public${image}`, import.meta.url))
	)));
});

test("top-level menu highlights follow the current destination and its query filters", () => {
	const scenarios = [
		["/collections/new-arrivals", "", ["new"]],
		["/collections/new-arrival", "", ["new"]],
		["/collections/all", "", ["explore-all"]],
		["/collections/plush", "", ["plush"]],
		["/collections/giant", "", ["ponyo-xl"]],
		["/collections/home", "", ["soft-home"]],
		["/collections/plush", "group=animals", ["plush"]],
		["/collections/plush", "group=characters", ["plush"]],
		["/collections/home", "group=cushions", ["soft-home"]],
		["/collections/all", "group=animals", ["animals"]],
		["/collections/all", "group=animals&animal=cats", ["animals"]],
		["/makers", "", ["makers"]],
		["/makers", "featured=true", ["makers"]],
		["/makers", "made_to_order=true", ["makers"]],
		["/collections/all", "gift=occasion", ["gifts"]],
		["/collections/all", "sort_by=price-ascending", ["gifts"]],
	];
	for (const [pathname, search, expected] of scenarios) {
		const active = Array.from(navigation)
			.filter((item) => isStoreNavigationItemCurrent(item, pathname, search))
			.map((item) => item.id);
		assert.deepEqual(active, expected, `${pathname}${search ? `?${search}` : ""}`);
	}
});

test("every registered menu destination highlights only its owning top-level section", () => {
	for (const item of navigation) {
		for (const link of [item, ...(item.children ?? [])]) {
			const url = new URL(link.href, "https://ponyo.test");
			const active = Array.from(navigation)
				.filter((candidate) => isStoreNavigationItemCurrent(candidate, url.pathname, url.searchParams.toString()))
				.map((candidate) => candidate.id);
			assert.deepEqual(active, [item.id], link.href);
			assert.equal(isStoreNavigationLinkCurrent(link.href, url.pathname, url.searchParams.toString()), true);
		}
	}
});

test("submenu highlights require their own matching query values", () => {
	const animalMenu = navigation.find((item) => item.id === "animals");
	const cats = animalMenu.children.find((child) => child.id === "cats");
	assert.equal(isStoreNavigationLinkCurrent(cats.href, "/collections/all", "group=animals&animal=cats&size=XL"), true);
	assert.equal(isStoreNavigationLinkCurrent(cats.href, "/collections/all", "group=animals&animal=bears"), false);
	const plushAnimals = navigation.find((item) => item.id === "plush").children.find((child) => child.id === "animals");
	assert.equal(isStoreNavigationLinkCurrent(plushAnimals.href, "/collections/plush", "group=animals"), true);
	assert.equal(isStoreNavigationLinkCurrent("/collections/all", "/collections/all", "group=animals"), false);
});

test("desktop and mobile headers consume the same menu data and expose globe and guest favorites", () => {
	assert.match(header, /STORE_NAVIGATION\.map\(\(entry\)/);
	assert.match(header, /<DesktopSiteNavigation/);
	assert.match(header, /STORE_NAVIGATION\.map\(\(item\)/);
	assert.match(header, /usePathname, useSearchParams/);
	assert.match(header, /isStoreNavigationItemCurrent\(item, pathname, currentSearch\)/);
	assert.match(header, /isStoreNavigationLinkCurrent\(child\.href, pathname, currentSearch\)/);
	assert.match(header, /<LocalizationPicker compact \/>/);
	assert.match(header, /href="\/wishlist"/);
	assert.match(header, /className="mobile-store-navigation"/);
	assert.doesNotMatch(header, /mobile-tab-bar|isAllRoute|isCategoryRoute/);
	assert.doesNotMatch(header, /className="mobile-menu-label"|className="mobile-help-links"/);
	assert.doesNotMatch(header, /campaign-announcement|MenuPreferences|collections\/all\?view=wishlist/);
});

test("desktop navigation spaces its menu destinations with a responsive gap", () => {
	const styles = read("../src/app/store-navigation.css");
	assert.match(styles, /\.store-header-desktop-nav \.desktop-site-navigation\s*\{\s*gap:\s*clamp\(22px,\s*2\.2vw,\s*38px\);/);
});

test("Categories is a mobile directory while desktop directs shoppers to the shared menu", () => {
	const page = read("../src/app/collections/page.tsx");
	const styles = read("../src/app/store-navigation.css");
	assert.match(page, /STORE_NAVIGATION\.map/);
	assert.match(page, /collections-mobile-directory/);
	assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.collections-landing-page \.collections-landing\s*\{\s*display:\s*none;/);
	assert.match(styles, /\.collections-mobile-directory,\s*\.collections-desktop-note\s*\{\s*display:\s*none;/);
	assert.match(styles, /\.collections-desktop-note\s*\{[^}]*display:\s*block;/);
	assert.match(header, /desktop-site-animal-card-image/);
	assert.match(header, /mobile-store-submenu-image/);
	assert.match(page, /collections-directory-animal-image/);
});

test("desktop Animals dropdown is centered beneath its trigger and uses compact hover cards", () => {
	const styles = read("../src/app/store-navigation.css");
	assert.match(styles, /\.desktop-site-animal-grid\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*center;/s);
	assert.match(styles, /\.store-header \.desktop-site-submenu--animals\s*\{[^}]*width:\s*min\(460px,[^}]*left:\s*50%;[^}]*transform:\s*translateX\(-50%\);/s);
	assert.match(styles, /\.desktop-site-animal-heading\s*\{[^}]*text-align:\s*center;/s);
	assert.match(styles, /\.desktop-site-animal-heading h2\s*\{[^}]*font-size:\s*10px;[^}]*letter-spacing:\s*\.14em;/s);
	assert.match(styles, /\.desktop-site-animal-heading p\s*\{[^}]*font-size:\s*11\.5px;/s);
	assert.match(styles, /\.desktop-site-animal-card-name\s*\{[^}]*font-size:\s*12px;/s);
	assert.match(styles, /\.desktop-site-animal-menu::before\s*\{[^}]*gold-vine-corner\.svg/s);
	assert.match(styles, /\.desktop-site-animal-card\s*\{[^}]*flex:\s*0 0 calc\(\(100% - 24px\) \/ 4\);/s);
	assert.match(styles, /\.desktop-site-animal-card:hover,\s*\.desktop-site-animal-card\[aria-current="page"\]\s*\{[^}]*background:[^;]+;[^}]*transform:\s*translateY\(-2px\);/s);
	assert.match(styles, /\.desktop-site-submenu \.desktop-site-animal-all\s*\{[^}]*width:\s*max-content;[^}]*margin:\s*12px auto 2px;/s);
	assert.match(header, /home\.aisles\.animal_sub/);
	assert.match(header, /className="desktop-site-showcase-cta desktop-site-animal-all"/);
	assert.doesNotMatch(header, /className="desktop-site-animal-all"[\s\S]*?<span aria-hidden="true">→<\/span>/);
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
