import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("homepage omits the retired Giant promo banner", () => {
	const home = read("../src/app/page.tsx");
	assert.doesNotMatch(home, /className="domina-band-intro"/);
	assert.doesNotMatch(home, /className="domina-band"/);
});

test("retired XL page redirects to Giant while Giant products use the canonical category", () => {
	const page = read("../src/app/pages/[slug]/page.tsx");
	const home = read("../src/app/page.tsx");
	const categories = read("../src/lib/product-categories.ts");
	assert.match(page, /if \(slug === "domina-xl"\)/);
	assert.match(page, /permanentRedirect\(`\/collections\/giant/);
	assert.match(home, /getLocalizedProducts\("sort=newest&limit=100"\)/);
	assert.match(home, /selectDistinctHomepageShelves\(products\)/);
	assert.match(categories, /export function isGiantProduct/);
	assert.match(categories, /categoryName\.includes\("giant"\)/);
});

test("New Discoveries is a six-item homepage grid while new-arrivals keeps its own route", () => {
	const home = read("../src/app/page.tsx");
	const homeStyles = read("../src/app/theme-parity-polish.css");
	const homeEditorialStyles = read("../src/app/home-editorial.css");
	const collections = read("../src/app/collections/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const products = read("../src/services/product.service.ts");
	const categories = read("../src/lib/product-categories.ts");
	const discoveriesShelf = home.match(/<ProductShelf[^>]*id="new-arrivals"[^>]*\/>/)?.[0] ?? "";
	assert.match(home, /getLocalizedProducts\("sort=newest&limit=100"\)/);
	assert.match(home, /selectDistinctHomepageShelves\(products\)/);
	assert.match(discoveriesShelf, /products=\{newDiscoveries\}/);
	assert.match(discoveriesShelf, /title="New Discoveries"/);
	assert.doesNotMatch(discoveriesShelf, /\brail\b/);
	assert.doesNotMatch(home, /marketplace-aisles|AisleCard|selectAisleProducts|getProductCategories|categoryData/);
	assert.match(homeStyles, /\.store-home #new-arrivals \.product-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
	assert.match(homeStyles, /\.store-home #new-arrivals \.section-head>div\s*\{[^}]*align-items:\s*center;[^}]*text-align:\s*center;/s);
	assert.match(homeEditorialStyles, /\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*?font-family:\s*var\(--font-nunito\)/s);
	assert.doesNotMatch(homeStyles, /\.store-home #new-arrivals \.section-title\s*\{[^}]*font-family:\s*var\(--font-italianno\),\s*cursive !important;/s);
	assert.equal((homeStyles.match(/^\.store-home #new-arrivals \.section-title\s*\{/gm) ?? []).length, 1);
	assert.match(homeStyles, /\.store-home #new-arrivals \.section-title::before\s*\{[^}]*width:\s*5px;[^}]*transform:\s*translateX\(-50%\) rotate\(45deg\);/s);
	assert.match(homeStyles, /\.store-home #new-arrivals \.section-title::after\s*\{[^}]*width:\s*64px;[^}]*linear-gradient\(/s);
	assert.match(homeStyles, /\.store-home #new-arrivals \.section-sub\s*\{[^}]*margin:\s*9px auto 0;/s);
	assert.match(homeStyles, /\.store-home #new-arrivals \.view-all\s*\{[^}]*grid-column:\s*2;[^}]*justify-self:\s*end;[^}]*font-family:\s*var\(--serif\)/s);
	assert.doesNotMatch(collections, /selectBalancedNewArrivals|newArrivals|collections-arrivals-title/);
	assert.match(shop, /const productQuery = isNewArrivals\s*\?\s*"sort=newest&limit=100"/);
	assert.match(shop, /const arrivalProducts = isNewArrivals \? selectBalancedNewArrivals\(filtered, 20\) : filtered/);
	assert.match(categories, /export function selectBalancedNewArrivals/);
	assert.match(categories, /for \(const slug of PRODUCT_CATEGORY_ROOT_SLUGS\)/);
	assert.match(shop, /\(isNewArrivals \|\| matchesCategory\(product, category\)\)/);
	assert.match(products, /sort=newest[\s\S]*?storefrontPreviewProducts\]\.reverse\(\)\.slice\(0, limit\)/);
});

test("Best Sellers follows banner 1, then How it works, Ponyo XL, banner 2 and the maker spotlight", () => {
	const home = read("../src/app/page.tsx");
	const homeStyles = read("../src/app/theme-parity-polish.css");
	const homeEditorialStyles = read("../src/app/home-editorial.css");
	const lifestyle = home.indexOf('<section className="lifestyle-break">');
	const bestSellers = home.indexOf('id="best-sellers"');
	assert.ok(bestSellers > lifestyle, "Best Sellers follows the lifestyle banner");
	assert.match(home, /selectDistinctHomepageShelves\(products\)/);
	assert.match(home, /id="best-sellers"[^>]*products=\{bestSellers\}/);
	assert.match(home, /id="best-sellers"[^>]*title="Best Sellers"/);
	assert.match(home, /id="domina-products"[^>]*products=\{giantPlush\}/);
	const howItWorks = home.indexOf("<HomeHowItWorks />");
	const giantShelfStart = home.indexOf('id="domina-products"');
	const giftBanner = home.indexOf("home-banner--gift-guide");
	const makerSpotlight = home.indexOf("<HomeMakerSpotlight");
	assert.ok(bestSellers < howItWorks && howItWorks < giantShelfStart && giantShelfStart < giftBanner && giftBanner < makerSpotlight, "sections follow the nine-section homepage order");
	assert.match(home, /Image src="\/images\/ponyo-homepage-3\.png"/);
	assert.match(home, /home\.banner\.gift_guide_title/);
	assert.match(home, /home\.banner\.gift_guide_cta/);
	assert.match(homeEditorialStyles, /\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*?\.store-home \.home-banner h2\s*\{[^}]*font-family:\s*var\(--font-nunito\)/s);
	assert.doesNotMatch(homeStyles, /\.store-home #best-sellers \.section-title\s*\{[^}]*font-family:\s*var\(--font-italianno\),\s*cursive !important;/s);
	assert.match(homeStyles, /\.store-home #best-sellers \.section-title::after\s*\{[^}]*linear-gradient\([^}]*#bb7180[^}]*#c49a5b/s);
	assert.match(homeStyles, /\.store-home #best-sellers \.product-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
	assert.match(homeStyles, /@media \(min-width: 768px\)\s*\{\s*\.store-home #best-sellers \.product-grid\s*\{[^}]*repeat\(4,\s*minmax\(0,\s*1fr\)\)/s);
	assert.doesNotMatch(homeStyles, /\.store-home #domina-products \.section-title\s*\{[^}]*font-family:\s*var\(--font-italianno\),\s*cursive !important;/s);
	assert.match(homeStyles, /\.store-home #domina-products \.section-title::after\s*\{[^}]*width:\s*64px;[^}]*linear-gradient\(/s);
	assert.match(homeStyles, /\.store-home #domina-products \.section-sub\s*\{[^}]*max-width:\s*44ch;[^}]*margin:\s*9px auto 0;[^}]*font-size:\s*14px;[^}]*text-align:\s*center;/s);
	assert.match(homeStyles, /\.store-home #domina-products \.view-all\s*\{[^}]*border:\s*1px solid #d5bd8d;[^}]*background:\s*linear-gradient\(135deg,\s*#fffaf0,\s*#f3e6ca\)/s);
	assert.match(homeStyles, /@media \(min-width: 1024px\)\s*\{\s*\.store-home > \.lifestyle-break:not\(\.home-character-story\)\s*\{[^}]*min-height:\s*clamp\(430px, 26vw, 500px\);/s);
});

test("desktop discovery, best-seller, and giant shelves show six products in one row", () => {
	const home = read("../src/app/page.tsx");
	const homeStyles = read("../src/app/theme-parity-polish.css");
	assert.match(home, /selectDistinctHomepageShelves\(products\)/);
	assert.match(home, /products=\{newDiscoveries\}/);
	assert.match(home, /products=\{bestSellers\}/);
	assert.match(home, /products=\{giantPlush\}/);
	const desktopShelfStyles = homeStyles.slice(homeStyles.lastIndexOf(".store-home #new-arrivals .product-grid,"));
	assert.match(desktopShelfStyles, /\.store-home #new-arrivals \.product-grid,\s*\.store-home #best-sellers \.product-grid,\s*\.store-home #domina-products \.product-grid\s*\{[^}]*grid-template-columns:\s*repeat\(6, minmax\(0, 1fr\)\);/s);
});

test("the homepage story sparkle has visible contrast inside its medallion", () => {
	const homeStyles = read("../src/app/theme-parity-polish.css");
	assert.match(
		homeStyles,
		/\.store-home \.home-character-story>div>span\s*\{[^}]*background:\s*linear-gradient\(145deg,\s*#fff8e8,\s*#f3e5c7\);[^}]*color:\s*#9a7436;/s,
	);
});

test("sorting supports repeated trigger, outside pointer, focus dismissal and Escape", () => {
	const source = read("../src/components/product/sort-select.tsx");
	const filters = read("../src/components/product/catalog-filter-panel.tsx");
	assert.ok(source.startsWith('"use client";'));
	assert.match(source, /<button type="button" className="sort-menu-trigger"/);
	assert.match(source, /onClick=\{\(\) => setIsOpen\(\(open\) => !open\)\}/);
	assert.match(source, /isOpen && <div id=\{optionsId\} className="sort-menu-options"/);
	assert.match(filters, /onToggle=\{\(event\) => \{\s*setIsOpen\(event\.currentTarget\.open\)/);
	assert.doesNotMatch(source, /<details|<summary/);
	assert.doesNotMatch(filters, /open=\{isOpen\}|<summary[^>]*onClick=/);
	for (const event of ["pointerdown", "focusin"]) {
		assert.ok(
			source.includes(`document.addEventListener("${event}", dismissOutside)`),
		);
		assert.ok(
			source.includes(
				`document.removeEventListener("${event}", dismissOutside)`,
			),
		);
	}
	assert.match(source, /!menu\.contains\(event\.target\)/);
	assert.match(source, /event\.key === "Escape"/);
	assert.match(source, /focus\(\{ preventScroll: true \}\)/);
	assert.doesNotMatch(source, /onSubmit=\{\(\) => setIsOpen\(false\)\}/);
	assert.match(source, /action=\{action\}/);
	assert.match(source, /type="submit" name="sort_by" value=\{option.value\}/);
	assert.match(source, /aria-expanded=\{isOpen\}/);
	assert.match(
		source,
		/if \(menu && event\.target instanceof Node && !menu\.contains\(event\.target\)\)\s*\{\s*setIsOpen\(false\)/,
	);
	assert.match(filters, /details\.open = false/);
	assert.match(
		read("../src/app/collection-theme.css"),
		/\.sort-menu:not\(\.is-open\)\s*>\s*\.sort-menu-options\s*\{\s*display: none;/,
	);
	assert.match(read("../src/app/collection-theme.css"), /\.sort-menu\.is-open \.sort-menu-chevron\s*\{\s*transform: rotate\(180deg\);/);
});
