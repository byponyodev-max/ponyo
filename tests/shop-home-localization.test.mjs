import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");
const context = { exports: {} };
vm.runInNewContext(
	ts.transpileModule(source, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText,
	context,
);
const translations = context.exports.appTranslations;

const shopKeys = [
	"shop.metadata.title", "shop.metadata.description", "shop.heading.all", "shop.heading.search",
	"shop.description.default", "shop.description.premium", "shop.category.all", "shop.category.bears",
	"shop.category.bunnies", "shop.category.cats", "shop.category.characters", "shop.category.new_arrivals",
	"shop.category.pandas", "shop.category.penguins", "shop.category.premium", "shop.category.puppies",
	"shop.category.trending", "shop.category.xl", "shop.category.rare", "shop.category.plush_toys",
	"shop.category.collectible_plush", "shop.category.character_plush", "shop.category.oversized",
	"shop.category.giant_plush", "shop.category.oversized_soft_objects", "shop.category.cushions",
	"shop.category.designer_cushions", "shop.category.character_pillows", "shop.category.soft_furniture",
	"shop.category.chairs", "shop.category.beds", "shop.category.seating", "shop.category.wall_decor",
	"shop.size.small",
	"shop.size.medium", "shop.size.large", "shop.size.giant", "shop.badge.rare", "shop.badge.premium",
	"shop.badge.new", "shop.filter.categories_aria",
	"shop.filter.product_categories_aria", "shop.filter.products_aria", "shop.filter.active_aria",
	"shop.filter.more_ways",
	"shop.filter.filters", "shop.filter.refine", "shop.filter.category", "shop.filter.size",
	"shop.filter.all", "shop.filter.any_size", "shop.filter.price", "shop.filter.price_range",
	"shop.filter.from", "shop.filter.to", "shop.filter.to_connector", "shop.filter.no_limit",
	"shop.filter.availability", "shop.filter.in_stock", "shop.filter.in_stock_only",
	"shop.filter.apply_price", "shop.filter.show_results", "shop.filter.clear", "shop.filter.clear_all",
	"shop.filter.remove", "shop.filter.size_value", "shop.filter.price_from", "shop.filter.price_to",
	"shop.sort.label", "shop.sort.current", "shop.sort.options_aria", "shop.sort.featured",
	"shop.sort.relevance", "shop.sort.best_selling", "shop.sort.title_ascending",
	"shop.sort.title_descending", "shop.sort.price_ascending", "shop.sort.price_descending",
	"shop.sort.created_ascending", "shop.sort.created_descending", "shop.count.plush",
	"shop.count.products", "shop.count.category", "shop.empty.title", "shop.empty.description",
	"shop.empty.cta",
];
const homeKeys = [
	"home.shelf.new_eyebrow", "home.shelf.new_title", "home.shelf.new_sub",
	"home.shelf.trending_eyebrow", "home.shelf.trending_title", "home.shelf.trending_sub",
	"home.shelf.coming_soon_eyebrow", "home.shelf.coming_soon_title", "home.shelf.coming_soon_sub",
	"home.shelf.coming_soon_link", "home.v2.new_title", "home.v2.new_sub", "home.v2.see_all",
	"home.more_plush.title", "home.more_plush.sub", "home.domina_shelf.eyebrow",
	"home.domina_shelf.title", "home.most_loved.eyebrow", "home.most_loved.title",
	"home.most_loved.sub", "home.aisles.see_more_simple", "home.aisles.view_all",
	"home.aisles.card_description.plush", "home.aisles.card_description.giant",
	"home.aisles.card_description.home",
	"home.aisles.empty_title", "home.aisles.empty", "home.aisles.wall_decor_sub",
	"home.see_all", "home.see_all_short",
	"home.category_rail.aria_label", "home.slides.choose_collection", "home.slides.label",
	"home.slides.plush_eyebrow", "home.slides.plush_body", "home.slides.plush_cta",
	"home.slides.giant_eyebrow", "home.slides.giant_body", "home.slides.giant_cta",
	"home.slides.home_eyebrow", "home.slides.home_body", "home.slides.home_cta",
	"home.size.marquee_label",
	"home.size.marquee_big_hugs", "home.size.marquee_up_to", "home.image_alt.lifestyle",
	"home.size.image_alt", "home.image_alt.carousel.xl",
	"home.image_alt.carousel.premium", "home.image_alt.carousel.new",
	"home.image_alt.carousel.collectibles",
];

test("shop and homepage copy has reviewed English, Japanese, and Korean entries", () => {
	for (const locale of ["en", "ja", "ko"]) {
		for (const key of [...shopKeys, ...homeKeys]) {
			assert.equal(typeof translations[locale]?.[key], "string", `${locale} is missing ${key}`);
			assert.ok(translations[locale][key].trim(), `${locale} has blank ${key}`);
		}
	}
	assert.notEqual(translations.ja["shop.metadata.title"], translations.en["shop.metadata.title"]);
	assert.notEqual(translations.ko["shop.metadata.title"], translations.en["shop.metadata.title"]);
	assert.ok(translations.ja["home.header.domina"]);
	assert.ok(translations.ko["home.header.domina"]);
	assert.match(translations.ja["shop.heading.search"], /\{query\}/);
	assert.match(translations.ko["shop.filter.remove"], /\{label\}/);
	assert.match(translations.ja["home.size.image_alt"], /\{size\}/);
});

test("homepage shop-all CTA uses concise copy across translations", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const english = readFileSync(new URL("../src/locales/en.default.json", import.meta.url), "utf8");
	assert.match(homePage, /translationKey="home\.marketplace\.hero_cta_shop" fallback="Shop all"/);
	assert.match(english, /"hero_cta_shop": "Shop all"/);
	assert.equal(translations.id["home.marketplace.hero_cta_shop"], "Belanja semua");
	assert.equal(translations.ja["home.marketplace.hero_cta_shop"], "すべての商品を見る");
	assert.equal(translations.ko["home.marketplace.hero_cta_shop"], "모든 상품 보기");
	assert.equal(translations["zh-CN"]["home.marketplace.hero_cta_shop"], "选购全部商品");
	assert.equal(translations.es["home.marketplace.hero_cta_shop"], "Comprar todo");
});

test("English homepage aisle copy centers soft toys", () => {
	const english = JSON.parse(readFileSync(new URL("../src/locales/en.default.json", import.meta.url), "utf8"));
	assert.doesNotMatch(english.home.aisles.title, /character/i);
	assert.match(english.home.aisles.sub, /soft toys at the heart of Ponyo/i);
	assert.match(english.home.aisles.sub, /Giant plush/i);
	assert.doesNotMatch(english.home.aisles.sub, /curated|collection/i);
	assert.equal(translations.en["home.aisles.view_all"], "Explore all collections");
});

test("homepage aisle-card descriptions are localized for every app locale", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const messageLoader = readFileSync(new URL("../src/i18n/messages.ts", import.meta.url), "utf8");
	const descriptionKeys = [
		"home.aisles.card_description.plush",
		"home.aisles.card_description.giant",
		"home.aisles.card_description.home",
	];
	assert.match(homePage, /t\(`home\.aisles\.card_description\.\$\{category\.slug\}`\)/);
	assert.doesNotMatch(homePage, /plush-led/i);
	assert.match(messageLoader, /appTranslations/);
	assert.match(messageLoader, /for \(const translations of supplementalTranslations\)/);

	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of descriptionKeys) {
			const value = translations[language]?.[key];
			assert.ok(value?.trim(), `${language} is missing ${key}`);
			assert.doesNotMatch(value, /plush-led/i, `${language}:${key} has outdated copy`);
			if (language !== "en") {
				assert.notEqual(value, translations.en[key], `${language}:${key} still uses English`);
			}
		}
	}
	assert.match(translations.id["home.aisles.sub"], /Mainan lembut adalah inti Ponyo/);
	assert.doesNotMatch(translations.id["home.aisles.sub"], /berbasis plush/i);
});

test("Ponyo brand copy keeps Home and future expansion centered on softness", () => {
	const english = JSON.parse(readFileSync(new URL("../src/locales/en.default.json", import.meta.url), "utf8"));
	const appTranslations = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	assert.equal(english.mp.hero_heading, "Rare, Premium, and Giant Plush");
	assert.equal(english.mp.hero_heading_accent, "Found For You");
	assert.equal(english.home.slides.new_eyebrow, "JUST LANDED");
	assert.match(english.mp.hero_body, /collectibles and cozy home accents/i);
	assert.match(english.pg.about.intro, /curated destination for soft toys/i);
	assert.match(english.pg.about.intro2, /hybrid soft toys and cozy home accents/i);
	assert.doesNotMatch(english.mp.hero_body, /plush-led/i);
	assert.doesNotMatch(english.pg.about.intro2, /plush-led/i);
	assert.doesNotMatch(appTranslations, /plush-led/i);
	assert.doesNotMatch(homePage, /plush-led/i);
});

test("homepage carousel copy matches each featured category in every locale", () => {
	const homeCarousel = readFileSync(new URL("../src/components/home/home-carousel.tsx", import.meta.url), "utf8");
	const heroKeys = [
		"home.slides.plush_eyebrow", "home.slides.plush_body", "home.slides.plush_cta",
		"home.slides.giant_eyebrow", "home.slides.giant_body", "home.slides.giant_cta",
		"home.slides.home_eyebrow", "home.slides.home_body", "home.slides.home_cta",
	];
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of heroKeys) {
			assert.ok(translations[language]?.[key]?.trim(), `${language} is missing ${key}`);
		}
	}
	assert.equal(translations.en["home.slides.plush_cta"], "Shop Plush");
	assert.equal(translations.en["home.slides.giant_cta"], "Shop Giant");
	assert.equal(translations.en["home.slides.home_cta"], "Shop Home");
	assert.match(homeCarousel, /kickerKey: "home\.slides\.plush_eyebrow"/);
	assert.match(homeCarousel, /descriptionKey: "home\.slides\.giant_body"/);
	assert.match(homeCarousel, /actionKey: "home\.slides\.home_cta"/);
	assert.match(homeCarousel, /aria-label=\{t\("home\.slides\.label", "Featured collections"\)\}/);
	assert.doesNotMatch(homeCarousel, /shop\.description\.default|home\.footer\.shop_all/);
});

test("shop metadata, labels, filters, counts, and empty states are wired to translations", () => {
	const shopPage = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	const filterPanel = readFileSync(new URL("../src/components/product/catalog-filter-panel.tsx", import.meta.url), "utf8");
	const sortSelect = readFileSync(new URL("../src/components/product/sort-select.tsx", import.meta.url), "utf8");
	const collectionStyles = readFileSync(new URL("../src/app/collection-theme.css", import.meta.url), "utf8");
	assert.match(shopPage, /export async function generateMetadata/);
	for (const key of ["shop.metadata.title", "shop.heading.search", "shop.description.default", "shop.description.all", "shop.description.plush", "shop.description.giant", "shop.description.home", "shop.description.new_arrivals", "shop.count.products", "shop.empty.title"]) {
		assert.ok(shopPage.includes(key), `shop page does not use ${key}`);
	}
	const collectionHeader = shopPage.match(/<header className=\{`collection-heading[\s\S]*?<\/header>/)?.[0] ?? "";
	assert.ok(collectionHeader, "shop page does not render a collection header");
	assert.match(collectionHeader, /<p>\{description\}<\/p>/, "collection header should render its descriptive copy");
	const translations = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");
	const defaultDescription = translations.match(/"shop\.description\.default": "([^"]+)"/)?.[1] ?? "";
	assert.ok(defaultDescription, "shop description translation is missing");
	assert.doesNotMatch(defaultDescription, /filter by|filter berdasarkan|絞り込|筛选|필터링/i);
	assert.doesNotMatch(shopPage, /shop\.badge\.(?:rare|premium|new)/);
	for (const key of ["shop.filter.filters", "shop.filter.category", "shop.filter.price_range", "shop.filter.show_results", "shop.size.small", "shop.size.medium", "shop.size.large", "shop.size.giant"]) {
		assert.ok(filterPanel.includes(key), `filter panel does not use ${key}`);
	}
	assert.match(filterPanel, /t\("shop\.filter\.animal", "Animal"\)/);
	assert.doesNotMatch(filterPanel, /showAnimalFilter/);
	assert.match(filterPanel, /name="max"[^>]*placeholder="0"/);
	for (const key of ["shop.sort.label", "shop.sort.current", "shop.sort.options_aria", "shop.sort.price_ascending"]) {
		assert.ok(sortSelect.includes(key), `sort menu does not use ${key}`);
	}
	assert.match(shopPage, /<details className="collection-sidebar-details" open>/);
	assert.match(shopPage, /<summary>\{t\("shop\.filter\.category"\)\}<\/summary>/);
	assert.doesNotMatch(shopPage, /collection-mobile-chips/);
	assert.match(collectionStyles, /\.collection-page \.all-filters\[open\]>\.all-filters-panel\s*\{[^}]*width: calc\(100vw - 26px\);[^}]*max-width: calc\(100vw - 26px\);/);
	assert.match(collectionStyles, /@media \(min-width: 1024px\)[\s\S]*?grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
	assert.match(collectionStyles, /\.collection-layout:has\(> \.collection-sidebar \.collection-sidebar-details:not\(\[open\]\)\)/);
});

test("homepage shelf, category rail, marquee, and descriptive image alt text use localized keys", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const homeStyles = readFileSync(new URL("../src/app/theme-parity.css", import.meta.url), "utf8");
	const homePolishStyles = readFileSync(new URL("../src/app/theme-parity-polish.css", import.meta.url), "utf8");
	const siteHeader = readFileSync(new URL("../src/components/layout/site-header.tsx", import.meta.url), "utf8");
	const homeCarousel = readFileSync(new URL("../src/components/home/home-carousel.tsx", import.meta.url), "utf8");
	const animalTabs = readFileSync(new URL("../src/components/home/animal-tabs.tsx", import.meta.url), "utf8");
	const productAnimals = readFileSync(new URL("../src/lib/product-animals.ts", import.meta.url), "utf8");
	const productGrid = readFileSync(new URL("../src/components/product/product-grid.tsx", import.meta.url), "utf8");
	const sparkleRain = readFileSync(new URL("../src/components/home/home-sparkle-rain.tsx", import.meta.url), "utf8");
	const shelf = readFileSync(new URL("../src/components/product/product-shelf.tsx", import.meta.url), "utf8");
	const productActions = readFileSync(new URL("../src/app/product-card-actions.css", import.meta.url), "utf8");
	const collections = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	for (const key of ["home.category_rail.aria_label", "home.size.marquee_label", "home.size.marquee_big_hugs", "home.image_alt.lifestyle", "home.size.image_alt"]) {
		assert.ok(homePage.includes(key), `homepage does not use ${key}`);
	}
	for (const key of ["home.aisles.empty_title", "home.aisles.empty", "home.aisles.view_all", "home.aisles.see_more_simple"]) {
		assert.ok(homePage.includes(key), `homepage does not use ${key}`);
	}
	const introStart = homePage.indexOf('<section className="home-marketplace-intro"');
	const introEnd = homePage.indexOf("</section>", introStart);
	const categoryRail = homePage.indexOf('<nav className="home-category-rail"');
	assert.ok(categoryRail > introStart && categoryRail < introEnd, "category rail should be integrated into the homepage intro");
	const rainRegionStart = homePage.indexOf('<div className="home-sparkle-rain-region">');
	const aislesStart = homePage.indexOf('<section className="marketplace-aisles store-container"');
	const aislesEnd = homePage.indexOf("</section>", aislesStart);
	const aislesSection = homePage.slice(aislesStart, aislesEnd);
	const rainRegionEnd = homePage.lastIndexOf("</div>", aislesStart);
	assert.match(homePage, /className="marketplace-aisles store-container" aria-labelledby="aisles-heading"/);
	assert.match(aislesSection, /home\.aisles\.eyebrow/, "the aisle eyebrow should remain");
	assert.match(aislesSection, /home\.aisles\.title/, "the aisle heading should be distinct from the homepage intro");
	assert.match(aislesSection, /home\.aisles\.sub/, "the aisle description should be distinct from the homepage intro");
	assert.match(aislesSection, /home\.aisles\.view_all/, "the view-all link should remain");
	assert.ok(rainRegionStart < homePage.indexOf("<HomeSparkleRain />"), "the rain canvas should be inside its visual region");
	assert.ok(rainRegionEnd > introEnd, "the rain region should contain the carousel and intro only");
	assert.doesNotMatch(homePage, /<AnimalTabs\b/, "the Shop by animal section should not appear on the homepage");
	assert.ok(homePage.includes("home-category-rail-heading"), "the category rail should have a visible heading");
	assert.ok(homePage.includes("home-category-rail-divider"), "the category rail should connect visually to the intro");
	assert.doesNotMatch(homePage, /className="domina-band"/);
	assert.doesNotMatch(homePage, /className="quick-faq store-container"/);
	assert.doesNotMatch(homePage, /New products in this category are coming soon/);
	assert.match(homeStyles, /grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
	assert.match(homePage, /t\("home\.size\.image_alt", \{ size: t\(`shop\.size\.\$\{tile\.name\.toLowerCase\(\)\}`\) \}\)/);
	assert.match(homePage, /plush: \{ card: "\/images\/categories\/plush\.png" \}/);
	assert.match(homePage, /giant: \{ card: "\/images\/categories\/giant\.png" \}/);
	assert.match(homePage, /home: \{ card: "\/images\/categories\/home\.png" \}/);
	assert.match(sparkleRain, /const particleCount = isMobile \? 140 : 320/);
	assert.match(sparkleRain, /const isStar = Math\.random\(\) < 0\.32/);
	assert.match(sparkleRain, /const colors = \["#aab3bf", "#dce1e7", "#b89045", "#e7c978"\]/);
	assert.match(sparkleRain, /const radius = isStar \? 3\.2 \+ Math\.random\(\) \* 1\.5 : 1\.2 \+ Math\.random\(\)/);
	assert.match(sparkleRain, /y: fromTop\s*\? effectTop - radius - Math\.random\(\) \* 8\s*: effectTop \+ Math\.random\(\) \* Math\.max\(1, effectBottom - effectTop\)/);
	assert.match(sparkleRain, /for \(let point = 0; point < 8; point \+= 1\)/);
	assert.doesNotMatch(sparkleRain, /isStreak|context\.stroke\(\)|context\.strokeStyle/);
	assert.doesNotMatch(sparkleRain, /#a9c8e6/i);
	assert.doesNotMatch(sparkleRain, /rgba\(169,\s*200,\s*230/i);
	assert.match(sparkleRain, /context\.shadowColor = particle\.color;/);
	assert.doesNotMatch(animalTabs, /data-sparkle-end/);
	assert.doesNotMatch(homeCarousel, /data-sparkle-end/);
	assert.doesNotMatch(homePage, /data-sparkle-end/);
	assert.doesNotMatch(sparkleRain, /data-sparkle-end|markerBounds/);
	assert.match(homePolishStyles, /\.store-home \.home-sparkle-rain-region\s*\{[^}]*position:\s*relative;[^}]*isolation:\s*isolate;/);
	assert.doesNotMatch(homePolishStyles, /\.store-home \.home-sparkle-rain-region\s*\{[^}]*overflow:\s*(?:clip|hidden)/);
	assert.match(homePolishStyles, /\.home-sparkle-rain\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*position:\s*absolute;[^}]*inset:\s*0;/);
	assert.match(sparkleRain, /width = region\.clientWidth;\s*height = region\.clientHeight;/);
	assert.match(sparkleRain, /const bounds = region\.getBoundingClientRect\(\);/);
	assert.match(sparkleRain, /const isVisible = bounds\.bottom > 0 && bounds\.top < window\.innerHeight;/);
	assert.match(sparkleRain, /context\.rect\(0,\s*effectTop,\s*width,\s*effectBottom - effectTop\)/);
	assert.match(sparkleRain, /context\.clip\(\)/);
	assert.match(sparkleRain, /particle\.y - particle\.radius > effectBottom/);
	assert.match(productAnimals, /name: "Puppies"[^]*tags: \["puppy"\]/);
	assert.match(productAnimals, /name: "Dogs"[^]*tags: \["dog", "corgi", "puppy"\]/);
	assert.match(productAnimals, /name: "Foxes"[^]*tags: \["fox"\]/);
	assert.match(productAnimals, /tags: \["bunny", "rabbit"\]/);
	assert.match(productAnimals, /tags: \["cat", "kitten", "kitty"\]/);
	assert.match(productAnimals, /name: "All animals", key: "shop\.category\.all", slug: "all", tags: \[\]/);
	assert.match(productAnimals, /return tags\.length === 0 \|\| tags\.some/);
	assert.match(animalTabs, /import \{ animalFilters, matchesAnimal \} from "@\/lib\/product-animals"/);
	assert.match(animalTabs, /\.slice\(0, 8\)/);
	assert.match(animalTabs, /fillColumns=\{\[2,\s*3,\s*5,\s*5\]\}/);
	assert.match(homePolishStyles, /@media \(min-width: 1024px\) and \(max-width: 1279px\) \{\s*\.animal-tabs-section \[role="tabpanel"\] \.product-grid \{\s*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/s);
	assert.match(homePolishStyles, /\.animal-tabs-section \[role="tabpanel"\] \.product-grid \{\s*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/s);
	const viewAllStyles = homePolishStyles.match(/\.marketplace-aisles-view-all\s*\{([^}]*)\}/)?.[1];
	assert.ok(viewAllStyles, "the explore-all link should have a dedicated style");
	assert.match(viewAllStyles, /padding:\s*0;/);
	assert.match(viewAllStyles, /border:\s*0;/);
	assert.match(viewAllStyles, /background:\s*transparent;/);
	assert.match(homePolishStyles, /\.store-home \.marketplace-aisle \{[^}]*border-radius:\s*0\s*!important/s);
	assert.match(homePolishStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.store-home \.marketplace-aisles-grid>\.marketplace-aisle \{[^}]*min-height:\s*0;/);
	assert.match(productGrid, /key: "drops"[\s\S]*key: "all"[\s\S]*key: "giant"/);
	assert.doesNotMatch(homePage, /home\.size\.\$\{tile\.name\.toLowerCase\(\)\}/);
	assert.match(homeCarousel, /key: "plush"[\s\S]*image: "\/images\/home-hero\/plush-hero\.png"/);
	assert.match(homeCarousel, /key: "giant"[\s\S]*image: "\/images\/home-hero\/giant-hero\.png"/);
	assert.match(homeCarousel, /key: "home"[\s\S]*image: "\/images\/home-hero\/home-hero\.png"/);
	assert.match(homeCarousel, /key: "new"[\s\S]*image: "\/images\/home-hero\/new-discoveries-hero\.png"/);
	assert.match(homePage, /home\.size\.title/);
	assert.match(siteHeader, /import \{ StoreSearch \} from "@\/components\/layout\/store-search"/);
	assert.match(siteHeader, /<StoreSearch \/>/);
	assert.match(homePage, /products\.filter\(\(product\) => getProductCategorySlug\(product\) === "giant"\)\.slice\(0, 6\)/);
	assert.match(collections, /t\("shop\.filter\.category"\)/);
	assert.doesNotMatch(collections, /shop\.filter\.product_category/);
	assert.match(collections, /return getProductCategorySlug\(product\) === canonicalCategory/);
	for (const image of [
		"plush-header.jpg",
		"giant-header.jpg",
		"home-header.jpg",
		"new-discoveries-header.jpg",
	]) {
		assert.ok(existsSync(new URL(`../public/images/collection-headers/${image}`, import.meta.url)), image);
		assert.ok(collections.includes(`/images/collection-headers/${image}`), image);
	}
	assert.match(collections, /plush: "\/images\/collection-headers\/plush-header\.jpg"/);
	assert.match(collections, /giant: "\/images\/collection-headers\/giant-header\.jpg"/);
	assert.match(collections, /home: "\/images\/collection-headers\/home-header\.jpg"/);
	assert.match(collections, /"new-arrivals": "\/images\/collection-headers\/new-discoveries-header\.jpg"/);
	assert.match(collections, /category === "new-arrival" \? "new-arrivals" : category/);
	assert.match(productActions, /white-space:\s*normal/);
	assert.match(productActions, /position:\s*absolute/);
	assert.match(homeCarousel, /home\.slides\.choose_collection/);
	assert.doesNotMatch(siteHeader, /className="(?:smart-)?domina-link"/);
	assert.match(shelf, /home\.most_loved\.eyebrow/);
});
