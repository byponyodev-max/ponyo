import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("homepage omits the retired Giant promo banner", () => {
	const home = read("../src/app/page.tsx");
	assert.doesNotMatch(home, /className="domina-band-intro"/);
	assert.doesNotMatch(home, /className="domina-band"/);
});

test("Domina has a dedicated image container and a separate results row", () => {
	const page = read("../src/app/pages/[slug]/page.tsx");
	assert.match(page, /className="domina-hero-media"><Image[^>]*fill/);
	assert.match(
		page,
		/className="domina-catalog-results">\s*<span[^>]*role="status"/,
	);
	assert.match(page, /className="domina-size-filter"/);
	assert.match(page, /<PageCopy[^>]*id="domina\.filter_aria" fallback="Filter XL plush"/);
	assert.equal((page.match(/inputMode="numeric"/g) || []).length, 2);
	assert.match(page, /<input type="hidden" name="sort_by" value=\{sort\}/);
	assert.match(
		page,
		/preservedFilters=\{preservedFilters\} options=\{localizedSortOptions\}/,
	);
});

test("Domina mobile controls have shrinkable tracks and a stacked catalog heading", () => {
	const css = read("../src/app/domina-responsive.css");
	const mobile = css.split("@media (max-width: 767px)")[1];
	assert.ok(
		read("../src/app/layout.tsx").includes('import "./domina-responsive.css"'),
	);
	assert.match(
		mobile,
		/\.domina-products-heading\s*\{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\);/,
	);
	assert.match(
		mobile,
		/\.domina-catalog-filters\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
	);
	assert.match(mobile, /\.domina-size-filter\s*\{\s*grid-column: 1 \/ -1;/);
	assert.match(
		mobile,
		/\.domina-catalog-results\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\);/,
	);
	assert.match(
		css,
		/\.domina-catalog-toolbar \.sort-filter\s*\{[^}]*display: grid;[^}]*grid-template-columns: auto minmax\(0, 1fr\);/,
	);
	assert.match(
		css,
		/input\[type="number"\]\s*\{[^}]*min-width: 0;[^}]*font-size: 16px;/,
	);
	assert.match(
		css,
		/\.sort-menu:not\(\.is-open\)\s*>\s*\.sort-menu-options\s*\{\s*display: none;/,
	);
	assert.match(
		mobile,
		/\.domina-hero-media\s*\{[^}]*position: relative;[^}]*grid-row: 1;/,
	);
	assert.match(mobile, /\.domina-page-hero-copy\s*\{[^}]*grid-row: 2;/);
});

test("retired XL page redirects to Giant while Giant products use the canonical category", () => {
	const page = read("../src/app/pages/[slug]/page.tsx");
	const home = read("../src/app/page.tsx");
	const categories = read("../src/lib/product-categories.ts");
	assert.match(page, /if \(slug === "domina-xl"\)/);
	assert.match(page, /permanentRedirect\(`\/collections\/giant/);
	assert.match(home, /getLocalizedProducts\("limit=100"\)/);
	assert.match(home, /products\.filter\(\(product\) => getProductCategorySlug\(product\) === "giant"\)/);
	assert.match(categories, /export function isDominaXLProduct/);
	assert.match(categories, /categoryName\.includes\("giant"\)/);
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
	assert.match(source, /onSubmit=\{\(\) => setIsOpen\(false\)\}/);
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

test("Domina uses restrained gold jellyfish and an editorial framed catalog", () => {
	const source = read("../src/app/pages/[slug]/page.tsx");
	const css = read("../src/app/domina-responsive.css");
	assert.match(source, /id="domina-catalog-gold" tone="gold"/);
	assert.match(source, /id="domina-catalog-pearl" tone="gold"/);
	assert.match(source, /id="domina-hero-gold" tone="gold"/);
	assert.match(source, /className="domina-editorial-frame"/);
	const heroGlints = source.match(/<div className="domina-hero-glints"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "";
	assert.match(heroGlints, /<svg viewBox="0 0 24 24" fill="currentColor"/);
	assert.doesNotMatch(heroGlints, /✧/);
	assert.doesNotMatch(source, /❄/);
	assert.match(css, /@keyframes domina-jellyfish-swim/);
	assert.match(
		css,
		/\.domina-jellyfish\s*\{[^}]*pointer-events: none;[^}]*animation: domina-jellyfish-swim/,
	);
	assert.match(
		css,
		/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.domina-page \.domina-jellyfish\s*\{\s*animation: none;/,
	);
	assert.match(css, /\.domina-page\s*\{[^}]*--domina-wine: #351a1b;/);
	assert.match(css, /\.domina-page \.domina-page-hero\s*\{[^}]*border-radius: 0;/);
	assert.match(css, /\.domina-page \.domina-trust article,[\s\S]*?border-radius: 2px;/);
	assert.match(css, /\.domina-page \.domina-products-heading\s*\{[^}]*background: #2b1b15;/);
});
