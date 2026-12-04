import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const header = readFileSync(
	new URL("../src/components/layout/site-header.tsx", import.meta.url),
	"utf8",
);
const search = readFileSync(
	new URL("../src/components/layout/store-search.tsx", import.meta.url),
	"utf8",
);
const styles = readFileSync(
	new URL("../src/app/theme-parity-polish.css", import.meta.url),
	"utf8",
);
const baseStyles = readFileSync(
	new URL("../src/app/theme-parity.css", import.meta.url),
	"utf8",
);

test("one sticky header keeps mobile controls in one row and exposes preferences in the menu", () => {
	assert.match(header, /<MenuPreferences className="mobile-menu-preferences" \/>/);
	assert.match(header, /mobile-help-links">[\s\S]*?href="\/collections\/all\?view=wishlist"/);
	assert.match(header, /<header\s+className="store-header"\s+id="site-header"/);
	assert.doesNotMatch(header, /smart-header|smartHeaderVisible|pinCompactHeader/);
	assert.doesNotMatch(header, /className="store-announcement"|className="store-ticker"|DeliveryRegionBanner/);
	assert.match(header, /desktopMenuOpen/);
	assert.match(header, /desktop-menu-featured/);
	assert.match(header, /<MenuPreferences className="desktop-menu-preferences" \/>/);
	assert.match(header, /<LocalizationPicker menuTab="destination" \/>[\s\S]*<LocalizationPicker menuTab="language" \/>[\s\S]*<LocalizationPicker menuTab="currency" \/>/);
	const mainHeader = header.split('<div className="store-header-main"')[1].split('className={`store-category-slot')[0];
	assert.doesNotMatch(mainHeader, /LocalizationPicker|desktop-header-localization/);
	assert.match(header, /className=\{`store-category-slot\$\{desktopMenuOpen \?/);
	assert.match(
		header,
		/<span className="menu-glyph" aria-hidden="true">\s*(?:<span className="menu-glyph-line" \/>\s*){3}<\/span>/,
	);
	assert.match(
		header,
		/<Link href="\/" className="store-logo-mark" aria-hidden="true" tabIndex=\{-1\}><Image src="\/images\/ponyo-jellyfish-mark\.png" alt="" width=\{40\} height=\{40\} className="store-logo-image" \/><\/Link>\s*<Link href="\/" className="store-logo" aria-label=\{t\("home\.header\.home", "Ponyo home"\)\}>PONYO<\/Link>/,
	);
	assert.match(
		header,
		/function JellyfishMark\(\{ className = "" \}: \{ className\?: string \}\) \{\s*return <Image src="\/images\/ponyo-jellyfish-mark\.png"/,
	);
	assert.match(baseStyles, /\.store-header\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/s);
	assert.match(
		baseStyles,
		/\.store-logo-mark\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;/s,
	);
	assert.match(baseStyles, /\.store-logo-image\s*\{[^}]*object-fit:\s*contain;/s);
	assert.match(
		styles,
		/\.store-header-main\s*\{[^}]*grid-template-areas:\s*"menu brand search";/s,
	);
	assert.match(
		styles,
		/\.store-header \.store-header-main\s*\{[^}]*grid-template-columns:\s*40px minmax\(0, 1fr\) 40px;[^}]*grid-template-areas:\s*"menu brand search";/s,
	);
	assert.match(
		styles,
		/\.store-header \.store-header-main \.store-brand-group\s*\{[^}]*justify-self:\s*center;/s,
	);
	assert.match(
		styles,
		/\.store-header \.store-header-main \.store-search-trigger>span:first-child\s*\{\s*display:\s*none;/,
	);
	assert.match(
		styles,
		/\.predictive-submit\s*\{[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);[^}]*color:\s*#382519;/s,
	);
	assert.match(
		styles,
		/\.store-header \.store-category-slot\s*\{\s*display: none !important;/,
	);
	assert.match(
		styles,
		/\.store-header \.store-category-slot\.is-open\s*\{\s*display: block !important;/,
	);
	assert.match(
		styles,
		/\.store-header \.store-header-main\s*\{[^}]*grid-template-areas:\s*"menu brand search actions";/s,
	);
	assert.match(styles, /grid-template-columns:\s*48px max-content minmax\(200px, 1fr\) max-content;/);
	assert.match(styles, /\.store-header-main \.store-logo\s*\{\s*font-size:\s*32px;/);
	assert.match(styles, /\.store-header-main \.store-logo\s*\{\s*font-size:\s*26px;/);
	assert.match(styles, /\.store-header \.store-header-main \.store-logo\s*\{\s*font-size:\s*28px;/);
	assert.match(baseStyles, /\.menu-glyph\s*\{[^}]*width:\s*28px;/s);
	assert.match(baseStyles, /\.menu-glyph\s*\{[^}]*gap:\s*6px;/s);
	assert.match(baseStyles, /\.menu-glyph-line\s*\{[^}]*background:\s*linear-gradient\(90deg,\s*#aeb4bd 0%,\s*#f0f2f4 50%,\s*#9da4ae 100%\);/s);
	assert.match(styles, /width:\s*min\(1680px, calc\(100% - 64px\)\)/);
	assert.match(styles, /background:\s*#faf7f4/);
	assert.match(styles, /color:\s*#3f302b/);
	assert.match(styles, /grid-template-columns:\s*minmax\(170px, 230px\) minmax\(0, 1fr\)/);
	assert.match(
		styles,
		/\.store-header-main \.store-actions\s*\{\s*display: none !important;/,
	);
});

test("desktop search is wider and mobile search results fill the viewport", () => {
	assert.match(
		styles,
		/\.store-header \.store-header-main \.store-search-trigger\s*\{\s*width:\s*100%;\s*max-width:\s*680px;/,
	);
	assert.match(
		search,
		/setCompactOpen\(fromCompactHeader \|\| compactHeader \|\| window\.matchMedia\("\(max-width: 767px\)"\)\.matches\)/,
	);
	assert.match(
		styles,
		/\.store-search-root\.is-compact-search-open \.predictive-search-popover\s*\{[^}]*height:\s*100dvh;[^}]*max-height:\s*100dvh;[^}]*inset:\s*0;/s,
	);
	assert.match(
		styles,
		/\.store-search-root\.is-compact-search-open \.predictive-search-popover \.predictive-results\s*\{[^}]*max-height:\s*none;[^}]*flex:\s*1 1 auto;/s,
	);
});

test("opened desktop search is narrower, centered horizontally, and stays at the top", () => {
	assert.match(
		styles,
		/\.store-search-root\.is-search-open:not\(\.is-compact-search-open\) \.predictive-search-popover\s*\{[^}]*width:\s*min\(1100px, calc\(100vw - 48px\)\);[^}]*position:\s*fixed;[^}]*top:\s*16px;[^}]*left:\s*50%;[^}]*transform:\s*translateX\(-50%\);/s,
	);
});
