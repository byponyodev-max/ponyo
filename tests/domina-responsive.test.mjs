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
	assert.match(home, /products\.filter\(\(product\) => getProductCategorySlug\(product\) === "giant"\)/);
	assert.match(categories, /export function isGiantProduct/);
	assert.match(categories, /categoryName\.includes\("giant"\)/);
});

test("Just Landed remains on the homepage and new-arrivals route, not the categories landing", () => {
	const home = read("../src/app/page.tsx");
	const collections = read("../src/app/collections/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const products = read("../src/services/product.service.ts");
	const categories = read("../src/lib/product-categories.ts");
	assert.match(home, /getLocalizedProducts\("sort=newest&limit=100"\)/);
	assert.match(home, /const arrivals = selectBalancedNewArrivals\(products, 20\)/);
	assert.doesNotMatch(collections, /selectBalancedNewArrivals|newArrivals|collections-arrivals-title/);
	assert.match(shop, /const productQuery = isNewArrivals\s*\?\s*"sort=newest&limit=100"/);
	assert.match(shop, /const arrivalProducts = isNewArrivals \? selectBalancedNewArrivals\(filtered, 20\) : filtered/);
	assert.match(categories, /export function selectBalancedNewArrivals/);
	assert.match(categories, /for \(const slug of PRODUCT_CATEGORY_ROOT_SLUGS\)/);
	assert.match(shop, /\(isNewArrivals \|\| matchesCategory\(product, category\)\)/);
	assert.match(products, /sort=newest[\s\S]*?storefrontPreviewProducts\]\.reverse\(\)\.slice\(0, limit\)/);
});

test("homepage category cards feature clean Giant plush and varied Home goods", () => {
	const home = read("../src/app/page.tsx");
	assert.match(home, /giant: \["cloud-lamb-giant", "clover-turtle-xl"\]/);
	assert.match(home, /home: \["daisy-flower-cushion", "moon-and-star-throw"\]/);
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
