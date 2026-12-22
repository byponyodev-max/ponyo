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

const seasonalCampaignNames = ["spring", "summer", "autumn", "winter", "halloween", "christmas"];

function assertSeasonalImageAssets(seasonalHero) {
	for (const season of seasonalCampaignNames) {
		assert.ok(seasonalHero.includes(`import ${season}Desktop from "../../../public/images/seasonal-hero/desktop/${season}.png";`));
		assert.ok(seasonalHero.includes(`import ${season}Mobile from "../../../public/images/seasonal-hero/mobile/${season}.png";`));
		assert.ok(seasonalHero.includes(`${season}: { desktop: ${season}Desktop, mobile: ${season}Mobile }`));
	}
	assert.match(seasonalHero, /src: images\.desktop/);
	assert.match(seasonalHero, /src: images\.mobile/);
}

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
	"shop.size.medium", "shop.size.large", "shop.size.giant", "shop.size.xl", "shop.badge.rare", "shop.badge.premium",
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
	"home.best_sellers.eyebrow", "home.best_sellers.title", "home.best_sellers.sub",
	"home.character_story.title", "home.character_story.cta", "home.image_alt.character_story",
	"home.more_plush.title", "home.more_plush.sub", "home.domina_shelf.eyebrow",
	"home.domina_shelf.title", "home.most_loved.eyebrow", "home.most_loved.title",
	"home.most_loved.sub",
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
	"home.seasonal.cta",
	...["spring", "summer", "autumn", "winter", "halloween", "christmas"].flatMap((season) => [
		`home.seasonal.${season}.eyebrow`,
		`home.seasonal.${season}.title`,
		`home.seasonal.${season}.body`,
	]),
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

test("desktop mega menu copy is translated for every app locale", () => {
	const keys = [
		"home.header.menu_categories_title",
		"home.header.menu_featured_title",
		"home.header.menu_products_loading",
		"home.header.menu_products_unavailable",
		"home.header.menu_products_empty",
	];
	for (const locale of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of keys) {
			assert.ok(translations[locale]?.[key]?.trim(), `${locale} is missing ${key}`);
		}
	}
});

test("seasonal homepage CTA uses localized collection copy", () => {
	const seasonalHero = readFileSync(new URL("../src/components/home/seasonal-campaign-hero.tsx", import.meta.url), "utf8");
	assert.match(seasonalHero, /t\("home\.seasonal\.cta", "Discover the collection"\)/);
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		assert.ok(translations[language]?.["home.seasonal.cta"]?.trim(), `${language} is missing the seasonal CTA`);
	}
});

test("the scrolling announcement line is absent from the storefront header", () => {
	const siteHeader = readFileSync(new URL("../src/components/layout/site-header.tsx", import.meta.url), "utf8");
	assert.doesNotMatch(siteHeader, /campaign-announcement|announcement_stage_zero/);
});

test("New Discoveries copy is warm and localized for every app locale", () => {
	const english = JSON.parse(readFileSync(new URL("../src/locales/en.default.json", import.meta.url), "utf8"));
	assert.equal(english.home.new_arrivals.title, "New Discoveries");
	assert.equal(translations.en["home.v2.new_title"], "New Discoveries");
	assert.match(translations.en["home.v2.new_sub"], /plush friends and cozy finds/);
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		assert.ok(translations[language]?.["home.shelf.new_eyebrow"]?.trim(), `${language} is missing the New Discoveries eyebrow`);
		assert.ok(translations[language]?.["home.v2.new_title"]?.trim(), `${language} is missing the New Discoveries title`);
		assert.ok(translations[language]?.["home.v2.new_sub"]?.trim(), `${language} is missing the New Discoveries description`);
	}
});

test("Best Sellers clearly identifies its P0 products as temporary curated picks", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const homeStyles = readFileSync(new URL("../src/app/theme-parity-polish.css", import.meta.url), "utf8");
	assert.match(homePage, /selectDistinctHomepageShelves\(products\)/);
	assert.match(homePage, /id="best-sellers"/);
	assert.match(homePage, /products=\{bestSellers\}/);
	assert.match(homePage, /description="A few curated favorites for now\. Sales rankings are coming as Ponyo grows\."/);
	assert.match(translations.en["home.best_sellers.sub"], /^A few curated favorites for now\.\nSales rankings are coming as Ponyo grows\.$/);
	assert.match(homeStyles, /\.store-home #best-sellers \.section-sub\s*\{[^}]*white-space:\s*pre-line;/s);
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		assert.ok(translations[language]?.["home.best_sellers.title"]?.trim(), `${language} is missing the Best Sellers title`);
		assert.match(translations[language]?.["home.best_sellers.sub"] ?? "", /ranking|peringkat|ランキング|순위|排名/i, `${language} explains the temporary ranking state`);
	}
});

test("the two homepage banners carry their own localized messages and never share a destination", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const seasonalHero = readFileSync(new URL("../src/components/home/seasonal-campaign-hero.tsx", import.meta.url), "utf8");
	assert.match(homePage, /Image src="\/images\/ponyo-homepage\.png" alt=\{t\("home\.image_alt\.lifestyle"\)\}/);
	assert.match(homePage, /Image src="\/images\/ponyo-homepage-3\.png" alt=\{t\("home\.image_alt\.character_story"\)\}/);
	assert.match(homePage, /<LocalizedText translationKey="home\.banner\.new_drop_title"/);
	assert.match(homePage, /<LocalizedText translationKey="home\.banner\.gift_guide_title"/);
	const bannerLinks = [...homePage.matchAll(/home-banner--[\w-]+[\s\S]*?<Link href="([^"]+)"/g)].map(([, href]) => href);
	const heroLink = seasonalHero.match(/seasonal-campaign-hero__action" href="([^"]+)"/)?.[1];
	assert.equal(bannerLinks.length, 2);
	assert.equal(new Set([...bannerLinks, heroLink]).size, 3, "hero and both banners link to different pages");
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of ["home.banner.new_drop_title", "home.banner.new_drop_cta", "home.banner.gift_guide_title", "home.banner.gift_guide_cta"]) {
			assert.ok(translations[language]?.[key]?.trim(), `${language} is missing ${key}`);
		}
	}
});

test("How it works and the maker spotlight are localized for every storefront locale", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const howItWorks = readFileSync(new URL("../src/components/home/home-how-it-works.tsx", import.meta.url), "utf8");
	const spotlight = readFileSync(new URL("../src/components/home/home-maker-spotlight.tsx", import.meta.url), "utf8");
	const spotlightStyles = readFileSync(new URL("../src/app/home-editorial.css", import.meta.url), "utf8");
	assert.match(homePage, /<HomeHowItWorks \/>/);
	assert.match(homePage, /spotlightMaker && <HomeMakerSpotlight maker=\{spotlightMaker\} \/>/);
	assert.match(homePage, /ponyoApi\.getMakerProfile\(featuredMaker\.slug\)/);
	assert.match(howItWorks, /home\.how\.preorder_body/);
	assert.match(howItWorks, /home\.how\.reserve_body/);
	assert.match(spotlight, /ProductGrid products=\{maker\.products\} preserveOrder/);
	assert.match(spotlight, /home-maker-spotlight-see-all/);
	assert.match(spotlight, /t\("home\.see_all_short", "See all"\)/);
	assert.match(spotlight, /maker\.profileImageUrl/);
	assert.match(spotlight, /home-maker-spotlight-monogram/);
	assert.match(spotlightStyles, /\.home-maker-spotlight-link \{[^}]*min-width: 178px;[^}]*min-height: 52px;[^}]*padding: 0 24px;[^}]*background: linear-gradient\(135deg, #fff8e6, #eed9a5\)/);
	assert.match(spotlightStyles, /\.home-maker-spotlight-link:focus-visible \{[^}]*outline: 2px solid #b99245/);
	assert.match(spotlightStyles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
	assert.match(spotlightStyles, /width: min\(100%, 900px\)/);
	assert.match(spotlightStyles, /\.store-home \.home-maker-spotlight\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
	assert.doesNotMatch(spotlightStyles, /\.store-home \.home-maker-spotlight::before/);
	assert.match(spotlightStyles, /@media \(max-width: 640px\)[\s\S]*?\.home-maker-spotlight-products > \.product-grid\s*\{\s*display: contents;/);
	assert.match(spotlightStyles, /@media \(max-width: 640px\)[\s\S]*?\.home-maker-spotlight-see-all\s*\{[^}]*display: flex;/);
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of ["home.hero.sentence", "home.how.title", "home.how.preorder_title", "home.how.preorder_body", "home.how.reserve_title", "home.how.reserve_body", "home.maker.eyebrow", "home.maker.cta", "home.maker.pieces_label"]) {
			assert.ok(translations[language]?.[key]?.trim(), `${language} is missing ${key}`);
		}
		assert.match(translations[language]["home.maker.pieces_label"], /\{\{name\}\}/);
	}
});

test("Ponyo brand copy keeps Home and future expansion centered on softness", () => {
	const english = JSON.parse(readFileSync(new URL("../src/locales/en.default.json", import.meta.url), "utf8"));
	const appTranslations = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	assert.equal(english.mp.hero_heading, "Rare, Premium, and Giant Plush");
	assert.equal(english.mp.hero_heading_accent, "Found For You");
	assert.equal(english.home.new_arrivals.title, "New Discoveries");
	assert.match(english.mp.hero_body, /collectibles and cozy home accents/i);
	assert.match(english.pg.about.intro, /curated destination for soft toys/i);
	assert.match(english.pg.about.intro2, /hybrid soft toys and cozy home accents/i);
	assert.doesNotMatch(english.mp.hero_body, /plush-led/i);
	assert.doesNotMatch(english.pg.about.intro2, /plush-led/i);
	assert.doesNotMatch(appTranslations, /plush-led/i);
	assert.doesNotMatch(homePage, /plush-led/i);
});

test("seasonal homepage campaign copy and art direction are localized", () => {
	const seasonalHero = readFileSync(new URL("../src/components/home/seasonal-campaign-hero.tsx", import.meta.url), "utf8");
	const campaignKeys = [
		"home.seasonal.cta",
		...["spring", "summer", "autumn", "winter", "halloween", "christmas"].flatMap((season) => [
			`home.seasonal.${season}.eyebrow`,
			`home.seasonal.${season}.title`,
			`home.seasonal.${season}.body`,
		]),
	];
	for (const language of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of campaignKeys) {
			assert.ok(translations[language]?.[key]?.trim(), `${language} is missing ${key}`);
		}
	}
	assert.notEqual(translations.en["home.seasonal.summer.title"], translations.es["home.seasonal.summer.title"]);
	assert.match(seasonalHero, /getSeasonalCampaign\(new Date\(\)\)/);
	assertSeasonalImageAssets(seasonalHero);
	assert.match(seasonalHero, /media="\(max-width: 767px\)"/);
	assert.match(seasonalHero, /t\("home\.hero\.sentence"/);
	assert.match(seasonalHero, /const syncCampaign = \(\) => setCampaign\(getSeasonalCampaign\(new Date\(\)\)\)/);
	assert.match(seasonalHero, /window\.setInterval\(syncCampaign, 60_000\)/);
	assert.match(seasonalHero, /document\.addEventListener\("visibilitychange", syncCampaign\)/);
	assert.doesNotMatch(seasonalHero, /seasonal-campaign-hero__preview|isPreviewingCampaign|previewNextCampaign|seasonalCampaignKeys/);
	assert.doesNotMatch(seasonalHero, /home\.seasonal\.\$\{campaign\}\.(?:eyebrow|title|body)/);
	assert.equal([...seasonalHero.matchAll(/<Link /g)].length, 1, "the hero has one collection link");
	assert.match(seasonalHero, /href="\/collections\/all"/);
	assert.doesNotMatch(seasonalHero, /process\.env\.NODE_ENV/);
	const homeEditorialStyles = readFileSync(new URL("../src/app/home-editorial.css", import.meta.url), "utf8");
	const localizedTypographyStyles = readFileSync(new URL("../src/app/localized-typography.css", import.meta.url), "utf8");
	assert.doesNotMatch(homeEditorialStyles, /seasonal-campaign-hero__preview/);
	for (const season of ["spring", "summer", "autumn", "halloween", "winter", "christmas"]) {
		assert.match(homeEditorialStyles, new RegExp(`data-season="${season}"`));
	}
	assert.match(localizedTypographyStyles, /@media \(min-width: 1024px\)[\s\S]*?:is\(html:lang\(ja\), html:lang\(ko\)\) main\.store-main \.seasonal-campaign-hero__copy\s*\{[^}]*width:\s*min\(620px,\s*48vw\);/s);
	assert.match(localizedTypographyStyles, /:is\(html:lang\(ja\), html:lang\(ko\)\) main\.store-main \.seasonal-campaign-hero__copy h1\s*\{[^}]*font-size:\s*clamp\(2rem,\s*3vw,\s*2\.375rem\) !important;[^}]*text-wrap:\s*pretty;/s);
	assert.match(homeEditorialStyles, /@media \(max-width: 767px\)[\s\S]*?seasonal-campaign-hero__copy h1/);
	assert.match(homeEditorialStyles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.seasonal-campaign-hero\s*\{[^}]*height:\s*calc\(100vh - 60px\);[^}]*height:\s*calc\(100svh - 60px\);[^}]*min-height:\s*calc\(100vh - 60px\);[^}]*min-height:\s*calc\(100svh - 60px\);/);
	assert.match(homeEditorialStyles, /@media \(min-width: 1024px\)[\s\S]*?\.store-home \.seasonal-campaign-hero\s*\{[^}]*height:\s*calc\(100svh - 98px\);/);
	assert.match(homeEditorialStyles, /@media \(min-width: 1024px\)[\s\S]*?seasonal-campaign-hero__copy h1/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__copy\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;[^}]*backdrop-filter:\s*none;/s);
	assert.match(homeEditorialStyles, /font-family:\s*var\(--season-title-family\)/);
	assert.match(homeEditorialStyles, /font-size:\s*clamp\(34px,\s*3\.3vw,\s*46px\)/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__copy--brand h1\s*\{[^}]*font-weight:\s*var\(--season-title-weight\);[^}]*-webkit-text-stroke:\s*var\(--season-title-outline\);/s);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__copy h1\s*\{[^}]*text-shadow:\s*var\(--season-title-shadow\);/s);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="summer"\][\s\S]*?--season-title-family:\s*"Trebuchet MS"/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="halloween"\][\s\S]*?--season-title-family:\s*"Palatino Linotype"[\s\S]*?--season-title-weight:\s*400;/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="halloween"\][\s\S]*?--season-title-ink:\s*#38294b;/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="halloween"\][\s\S]*?--season-title-outline:\s*1\.3px rgb\(255 255 255 \/ 98%\);/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__action\s*\{[^}]*background:\s*var\(--season-button-bg\);[^}]*box-shadow:\s*var\(--season-button-glow\);[^}]*color:\s*var\(--season-button-ink\);/s);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__action\s*\{[^}]*min-height:\s*54px;[^}]*font-size:\s*14px;/s);
	const seasonalOverlayBlocks = [...homeEditorialStyles.matchAll(/\.store-home \.seasonal-campaign-hero\[data-season="(spring|summer|autumn|halloween|winter|christmas)"\]\s*\{([\s\S]*?)\n\}/g)]
		.map(([, , styles]) => styles.match(/--season-overlay:\s*([\s\S]*?);/)?.[1]);
	assert.equal(seasonalOverlayBlocks.length, 6);
	assert.ok(seasonalOverlayBlocks.every((overlay) => overlay?.includes("linear-gradient(90deg")), "each season gets a seamless text-side wash");
	const seasonalTitleWeights = [...homeEditorialStyles.matchAll(/\.store-home \.seasonal-campaign-hero\[data-season="(spring|summer|autumn|halloween|winter|christmas)"\]\s*\{([\s\S]*?)\n\}/g)]
		.map(([, , styles]) => Number(styles.match(/--season-title-weight:\s*(\d+)/)?.[1]));
	assert.equal(seasonalTitleWeights.length, 6);
	assert.ok(seasonalTitleWeights.every((weight) => weight <= 500), "seasonal title weights stay light enough to read elegantly");
	const seasonalButtonBackgrounds = [...homeEditorialStyles.matchAll(/\.store-home \.seasonal-campaign-hero\[data-season="(spring|summer|autumn|halloween|winter|christmas)"\]\s*\{([\s\S]*?)\n\}/g)]
		.map(([, , styles]) => styles.match(/--season-button-bg:\s*([^;]+);/)?.[1]);
	assert.equal(seasonalButtonBackgrounds.length, 6);
	assert.equal(new Set(seasonalButtonBackgrounds).size, 6, "each season has a distinct, restrained CTA palette");
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="spring"\][\s\S]*?--season-button-bg:\s*linear-gradient\(180deg,\s*#9b6670,\s*#754752\);/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="summer"\][\s\S]*?--season-button-bg:\s*linear-gradient\(180deg,\s*#a2523d,\s*#73392f\);/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="halloween"\][\s\S]*?--season-button-border:\s*#e6c27a;/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="halloween"\][\s\S]*?--season-button-bg:\s*linear-gradient\(180deg,\s*#664273,\s*#402d53\);/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero\[data-season="christmas"\][\s\S]*?--season-button-bg:\s*linear-gradient\(180deg,\s*#934c50,\s*#69363b\);/);
	assert.match(homeEditorialStyles, /\.seasonal-campaign-hero__action::after\s*\{[^}]*content:\s*"→";/);
});

test("shop metadata, labels, filters, counts, and empty states are wired to translations", () => {
	const shopPage = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	const filterPanel = readFileSync(new URL("../src/components/product/catalog-filter-panel.tsx", import.meta.url), "utf8");
	const sortSelect = readFileSync(new URL("../src/components/product/sort-select.tsx", import.meta.url), "utf8");
	const collectionStyles = readFileSync(new URL("../src/app/collection-theme.css", import.meta.url), "utf8");
	assert.match(shopPage, /export async function generateMetadata/);
	for (const key of ["shop.metadata.title", "shop.heading.search", "shop.description.default", "shop.description.all", "shop.description.plush", "shop.description.ponyo_xl", "shop.description.home", "shop.description.new_arrivals", "shop.count.products", "shop.empty.title"]) {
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
	for (const key of ["shop.filter.filters", "shop.filter.category", "shop.filter.price_range", "shop.filter.show_results", "shop.size.small", "shop.size.medium", "shop.size.large", "shop.size.xl"]) {
		assert.ok(filterPanel.includes(key), `filter panel does not use ${key}`);
	}
	assert.match(filterPanel, /t\("shop\.filter\.animal", "Animal"\)/);
	assert.doesNotMatch(filterPanel, /showAnimalFilter/);
	assert.match(filterPanel, /name="max"[^>]*placeholder="0"/);
	for (const key of ["shop.sort.label", "shop.sort.current", "shop.sort.options_aria", "shop.sort.price_ascending"]) {
		assert.ok(sortSelect.includes(key), `sort menu does not use ${key}`);
	}
	assert.doesNotMatch(shopPage, /collection-sidebar/);
	assert.match(shopPage, /<CatalogFilterPanel categories=\{filterCategories\}/);
	assert.match(shopPage, /fillSlots fillColumns=\{\[2, 3, 6, 6\]\}/);
	assert.doesNotMatch(shopPage, /collection-mobile-chips/);
	assert.match(collectionStyles, /\.collection-page \.all-filters\[open\]>\.all-filters-panel\s*\{[^}]*width: calc\(100vw - 26px\);[^}]*max-width: calc\(100vw - 26px\);/);
	assert.match(collectionStyles, /@media \(min-width: 1024px\)\s*\{\s*\.collection-page \.product-grid\s*\{\s*grid-template-columns: repeat\(6, minmax\(0, 1fr\)\);/);
});

test("homepage New Discoveries shelf and size guide use localized keys", () => {
	const homePage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	const sizeGuidePage = readFileSync(new URL("../src/app/size-guide/page.tsx", import.meta.url), "utf8");
	const homeStyles = readFileSync(new URL("../src/app/theme-parity.css", import.meta.url), "utf8");
	const homePolishStyles = readFileSync(new URL("../src/app/theme-parity-polish.css", import.meta.url), "utf8");
	const siteHeader = readFileSync(new URL("../src/components/layout/site-header.tsx", import.meta.url), "utf8");
	const seasonalHero = readFileSync(new URL("../src/components/home/seasonal-campaign-hero.tsx", import.meta.url), "utf8");
	const animalTabs = readFileSync(new URL("../src/components/home/animal-tabs.tsx", import.meta.url), "utf8");
	const productAnimals = readFileSync(new URL("../src/lib/product-animals.ts", import.meta.url), "utf8");
	const productGrid = readFileSync(new URL("../src/components/product/product-grid.tsx", import.meta.url), "utf8");
	const sparkleRain = readFileSync(new URL("../src/components/home/home-sparkle-rain.tsx", import.meta.url), "utf8");
	const shelf = readFileSync(new URL("../src/components/product/product-shelf.tsx", import.meta.url), "utf8");
	const productActions = readFileSync(new URL("../src/app/product-card-actions.css", import.meta.url), "utf8");
	const collections = readFileSync(new URL("../src/app/shop/page.tsx", import.meta.url), "utf8");
	for (const key of ["home.size.marquee_label", "home.size.marquee_big_hugs", "home.size.image_alt"]) {
		assert.ok(sizeGuidePage.includes(key), `size guide does not use ${key}`);
	}
	assert.ok(homePage.includes("home.image_alt.lifestyle"), "homepage lifestyle image alt text is localized");
	const rainRegionStart = homePage.indexOf('<div className="home-sparkle-rain-region">');
	const seasonalHeroStart = homePage.indexOf("<SeasonalCampaignHero");
	const discoveriesShelfStart = homePage.indexOf('<ProductShelf className="home-live-shelf" id="new-arrivals"');
	assert.ok(seasonalHeroStart > rainRegionStart && discoveriesShelfStart > seasonalHeroStart, "New Discoveries should follow the seasonal hero");
	assert.doesNotMatch(homePage, /marketplace-aisles|AisleCard|selectAisleProducts|getProductCategories|categoryData/);
	assert.doesNotMatch(homePage, /home-marketplace-intro|home-category-rail/, "the campaign hero should not have a second intro or category panel");
	assert.doesNotMatch(homePage, /<AnimalTabs\b/, "the Shop by animal section should not appear on the homepage");
	assert.doesNotMatch(homePage, /className="domina-band"/);
	assert.doesNotMatch(homePage, /className="quick-faq store-container"/);
	assert.doesNotMatch(homePage, /New products in this category are coming soon/);
	assert.match(homeStyles, /grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
	assert.match(sizeGuidePage, /t\("home\.size\.image_alt", \{ size: t\(`shop\.size\.\$\{tile\.name\.toLowerCase\(\)\}`\) \}\)/);
	assert.match(homePage, /const \{ newDiscoveries, bestSellers, giantPlush \} = selectDistinctHomepageShelves\(products\)/);
	assert.match(seasonalHero, /<HomeSparkleRain season=\{campaign\} \/>/);
	assert.match(sparkleRain, /getSeasonalParticleTheme\(season\)/);
	assert.match(sparkleRain, /data-season=\{season\}/);
	assert.match(sparkleRain, /y: fromTop\s*\? effectTop - radius - Math\.random\(\) \* 8\s*: effectTop \+ Math\.random\(\) \* Math\.max\(1, effectBottom - effectTop\)/);
	assert.match(sparkleRain, /function drawSnowflake/);
	assert.match(sparkleRain, /function drawMapleLeaf/);
	assert.match(sparkleRain, /function drawSakuraBlossom/);
	assert.match(sparkleRain, /function drawBat/);
	assert.match(sparkleRain, /prefersReducedMotion/);
	assert.match(sparkleRain, /\}, \[season\]\);/);
	assert.doesNotMatch(homePolishStyles, /\.home-sparkle-rain\s*\{[^}]*display:\s*none/);
	assert.doesNotMatch(homePolishStyles, /\.seasonal-campaign-preview/);
	assert.doesNotMatch(animalTabs, /data-sparkle-end/);
	assert.doesNotMatch(seasonalHero, /data-sparkle-end/);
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
	assert.match(productAnimals, /name: "Dogs"[^]*tags: \["dog", "corgi", "puppy"\]/);
	assert.doesNotMatch(productAnimals, /name: "Puppies"/);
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
	assert.match(productGrid, /key: "drops"[\s\S]*key: "all"[\s\S]*key: "giant"/);
	assert.doesNotMatch(sizeGuidePage, /home\.size\.\$\{tile\.name\.toLowerCase\(\)\}/);
	assertSeasonalImageAssets(seasonalHero);
	assert.match(sizeGuidePage, /home\.size\.title/);
	assert.match(siteHeader, /import \{ StoreSearch \} from "@\/components\/layout\/store-search"/);
	assert.match(siteHeader, /<StoreSearch \/>/);
	assert.match(homePage, /selectDistinctHomepageShelves\(products\)/);
	assert.match(homePage, /products=\{giantPlush\}/);
	assert.doesNotMatch(collections, /collection-sidebar/);
	assert.match(collections, /<CatalogFilterPanel/);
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
	assert.match(seasonalHero, /home\.seasonal\.cta/);
	assert.doesNotMatch(siteHeader, /className="(?:smart-)?domina-link"/);
	assert.match(shelf, /home\.most_loved\.eyebrow/);
});
