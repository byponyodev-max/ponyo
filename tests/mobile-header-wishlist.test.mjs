import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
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
const layout = readFileSync(
	new URL("../src/app/layout.tsx", import.meta.url),
	"utf8",
);
const shopPage = readFileSync(
	new URL("../src/app/shop/page.tsx", import.meta.url),
	"utf8",
);

test("browser tab uses the official Ponyo jellyfish icon instead of the default favicon", () => {
	assert.match(layout, /icons:\s*\{\s*icon:\s*"\/ponyo-jellyfish\.png",\s*shortcut:\s*"\/ponyo-jellyfish\.png"/s);
	assert.match(layout, /apple:\s*"\/ponyo-jellyfish\.png"/);
	assert.equal(existsSync(new URL("../src/app/favicon.ico", import.meta.url)), false);
	assert.equal(existsSync(new URL("../public/ponyo-jellyfish.png", import.meta.url)), true);
});

test("one sticky header keeps mobile controls in one row and exposes preferences in the menu", () => {
	assert.match(header, /<MenuPreferences className="mobile-menu-preferences" \/>/);
	assert.match(header, /mobile-help-links">[\s\S]*?href="\/collections\/all\?view=wishlist"/);
	assert.match(header, /<header\s+className="store-header"\s+id="site-header"/);
	assert.doesNotMatch(header, /smart-header|smartHeaderVisible|pinCompactHeader/);
	assert.doesNotMatch(header, /className="store-announcement"|className="store-ticker"|DeliveryRegionBanner/);
	assert.match(header, /desktopMenuOpen/);
	assert.match(header, /<MenuPreferences className="desktop-menu-preferences" \/>/);
	assert.match(header, /<LocalizationPicker menuTab="destination" \/>[\s\S]*<LocalizationPicker menuTab="language" \/>[\s\S]*<LocalizationPicker menuTab="currency" \/>/);
	const mainHeader = header.split('<div className="store-header-main"')[1].split('className={`store-category-slot')[0];
	assert.doesNotMatch(mainHeader, /LocalizationPicker|desktop-header-localization/);
	assert.doesNotMatch(mainHeader, /view=wishlist/);
	assert.match(header, /desktop-menu-help-links[\s\S]*?href="\/collections\/all\?view=wishlist"/);
	assert.match(header, /className=\{`store-category-slot\$\{desktopMenuOpen \?/);
	assert.match(
		header,
		/<span className="menu-glyph" aria-hidden="true">\s*(?:<span className="menu-glyph-line" \/>\s*){3}<\/span>/,
	);
	assert.match(
		header,
		/<Link href="\/" className="store-logo-mark" aria-hidden="true" tabIndex=\{-1\}><Image src="\/ponyo-jellyfish\.png" alt="" width=\{40\} height=\{40\} className="store-logo-image" \/><\/Link>\s*<Link href="\/" className="store-logo" aria-label=\{t\("home\.header\.home", "Ponyo home"\)\}>PONYO<\/Link>/,
	);
	assert.match(
		header,
		/function JellyfishMark\(\{ className = "" \}: \{ className\?: string \}\) \{\s*return <Image src="\/ponyo-jellyfish\.png"/,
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
	assert.match(styles, /grid-template-columns:\s*48px minmax\(0, 1fr\) 48px max-content;/);
	assert.match(styles, /\.store-header \.store-category-slot\.is-open \.store-navigation\s*\{[^}]*display:\s*grid !important;[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/s);
	assert.match(styles, /\.store-header \.store-category-slot\.is-open \.menu-navigation-group\s*\{[^}]*flex-wrap:\s*wrap;/s);
	assert.match(styles, /\.store-header-main \.store-logo\s*\{\s*font-size:\s*32px;/);
	assert.match(styles, /\.store-header-main \.store-logo\s*\{\s*font-size:\s*26px;/);
	assert.match(styles, /\.store-header \.store-header-main \.store-logo\s*\{\s*font-size:\s*28px;/);
	assert.match(baseStyles, /\.menu-glyph\s*\{[^}]*width:\s*28px;/s);
	assert.match(baseStyles, /\.menu-glyph\s*\{[^}]*gap:\s*6px;/s);
	assert.match(baseStyles, /\.menu-glyph-line\s*\{[^}]*background:\s*linear-gradient\(90deg,\s*#aeb4bd 0%,\s*#f0f2f4 50%,\s*#9da4ae 100%\);/s);
	assert.match(styles, /width:\s*min\(1680px, calc\(100% - 64px\)\)/);
	assert.match(styles, /background:\s*#faf7f4/);
	assert.match(styles, /color:\s*#3f302b/);
	assert.match(styles, /grid-template-columns:\s*minmax\(190px, 250px\) minmax\(0, 1fr\)/);
	assert.match(
		styles,
		/\.store-header-main \.store-actions\s*\{\s*display: none !important;/,
	);
});

test("desktop header uses the mobile search icon and search results still fill the viewport", () => {
	const desktopLayout = styles.slice(
		styles.lastIndexOf(".store-header .store-header-main {\n        width: min(1680px, calc(100% - 64px));\n        min-height: 64px;"),
	);
	assert.match(
		desktopLayout,
		/\.store-header \.store-header-main \.store-search-trigger\s*\{\s*width:\s*100%;\s*min-width:\s*0;\s*height:\s*42px;/,
	);
	assert.doesNotMatch(desktopLayout, /\.store-header \.store-header-main \.store-search-trigger>span:first-child\s*\{\s*display:\s*none;/);
	assert.match(
		desktopLayout,
		/\.store-header \.store-header-main \.store-search-trigger-icon\s*\{[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);[^}]*color:\s*#382519;/s,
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

test("desktop header exposes hoverable collection submenus and reduces the hero height", () => {
	assert.match(header, /className="desktop-site-navigation"/);
	assert.match(header, /onPointerEnter=\{\(event\) => \{\s*if \(event\.pointerType === "mouse"\) setActiveGroup\(hasSubmenu \? id : null\);/);
	assert.match(header, /aria-expanded=\{hasSubmenu \? isOpen : undefined\}/);
	assert.match(header, /id: "explore-all"[\s\S]*id: "new-arrivals"[\s\S]*id: "animals"[\s\S]*id: "accessories"[\s\S]*id: "personalized"[\s\S]*id: "newsletter"/);
	assert.match(header, /animalFilters\.slice\(1\)\.flatMap/);
	assert.match(header, /type=Character%20Cushion/);
	assert.match(header, /type=Throw%20Blanket/);
	assert.match(header, /type=Beds/);
	assert.match(header, /<MenuPreferences className="desktop-menu-preferences desktop-menu-preferences--personalized" \/>/);
	assert.match(header, /className="desktop-personalized-wishlist"[\s\S]*?<HeartGlyph \/>[\s\S]*?home\.header\.wishlist/);
	assert.match(header, /href: "\/rare-alerts"/);
	assert.match(header, /className="store-header-desktop-nav">[\s\S]*<DesktopSiteNavigation/);
	assert.match(shopPage, /const productType = \(first\(query\.type\) \?\? ""\)\.trim\(\)/);
	assert.match(shopPage, /product\.productType \?\? ""\)\.trim\(\)\.toLowerCase\(\) === productType\.toLowerCase\(\)/);
	assert.match(shopPage, /filterUrl\(\["animal", "type", "size"/);
	const desktopLayout = styles.slice(
		styles.lastIndexOf(".store-header .store-header-main {\n        width: min(1680px, calc(100% - 64px));\n        min-height: 64px;"),
	);
	assert.match(desktopLayout, /grid-template-areas:\s*"brand search";/);
	assert.match(desktopLayout, /\.store-header \.store-header-main \.store-logo\s*\{[^}]*position:\s*absolute;[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/s);
	assert.match(desktopLayout, /\.store-header \.desktop-site-submenu--personalized\.desktop-site-submenu--mega\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) auto;/s);
	assert.match(desktopLayout, /\.desktop-menu-preferences--personalized\s*\{[^}]*grid-template-columns:\s*minmax\(120px, \.34fr\) minmax\(0, 1fr\);/s);
	assert.match(desktopLayout, /\.desktop-menu-preferences--personalized \.menu-preferences-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/s);
	assert.match(desktopLayout, /\.desktop-menu-preferences--personalized \.localization-picker \+ \.localization-picker\s*\{\s*border-left:\s*0;/);
	assert.match(desktopLayout, /\.desktop-menu-preferences--personalized \.localization-menu-setting-copy\s*\{[^}]*grid-template-columns:\s*minmax\(74px, \.8fr\) minmax\(0, 1fr\);/s);
	assert.match(desktopLayout, /\.desktop-site-submenu \.desktop-personalized-actions > \.desktop-personalized-wishlist\s*\{[^}]*justify-content:\s*flex-start;[^}]*border-color:/s);
	assert.match(desktopLayout, /\.desktop-personalized-actions\s*\{[^}]*display:\s*flex;/s);
	assert.match(styles, /\.desktop-site-nav-group\.is-open > \.desktop-site-submenu\s*\{\s*display:\s*grid;/);
	assert.match(
		styles,
		/@media \(min-width: 1024px\)\s*\{[\s\S]*?\.store-home \.seasonal-campaign-hero\s*\{\s*height:\s*clamp\(460px,\s*82svh,\s*660px\);/,
	);
	assert.match(styles, /\.desktop-site-nav-trigger:focus-visible/);
	assert.match(header, /<MenuPreferences className="mobile-menu-preferences" \/>/);
});

test("desktop collection menus open a full-width panel with at most three matching product previews", () => {
	const navigationItems = header.slice(
		header.indexOf("const desktopNavigationItems"),
		header.indexOf("function MenuNavLink"),
	);
	const accessoryLinks = header.slice(
		header.indexOf("const accessoryLinks"),
		header.indexOf("const desktopNavigationItems"),
	);
	const desktopNavigation = header.slice(
		header.indexOf("function DesktopSiteNavigation"),
		header.indexOf("function JellyfishMark"),
	);
	assert.match(navigationItems, /id: "explore-all"[\s\S]*?featuredCategory: "all"[\s\S]*?submenu: productCategoryLinks/);
	assert.match(navigationItems, /id: "animals"[\s\S]*?featuredCategory: "plush"/);
	assert.match(navigationItems, /id: "accessories"[\s\S]*?featuredCategory: "cross"[\s\S]*?submenu: accessoryLinks/);
	assert.match(accessoryLinks, /title: "Cushions"[\s\S]*title: "Throw Blankets"[\s\S]*title: "Beds"[\s\S]*title: "Rugs"[\s\S]*title: "Home Decor"/);
	assert.doesNotMatch(accessoryLinks, /animalBrowseLinks|animal=/);
	assert.match(header, /function getSoftAccessoryKind\(product: Product\)[\s\S]*?return "cushion"[\s\S]*?return "blanket"[\s\S]*?return "soft-seating"[\s\S]*?return "rug"/);
	assert.match(header, /function getAccessoryPreviewProducts\(products: Product\[\]\)[\s\S]*?for \(const kind of \["cushion", "blanket", "soft-seating"\][\s\S]*?const oneSoftRug[\s\S]*?\.slice\(0, 3\)/);
	assert.match(desktopNavigation, /featuredCategory === "cross"\s*\?\s*getAccessoryPreviewProducts\(matchingProducts\)/);
	assert.match(desktopNavigation, /PRODUCT_CATEGORY_DEFINITIONS\.flatMap\(\(\{ slug \}\) => \{[\s\S]*?matchingProducts\.find\(\(candidate\) => getProductCategorySlug\(candidate\) === slug\)/);
	assert.match(header, /matchesAnimal\(product, animalTags\)/);
	assert.match(desktopNavigation, /featuredCategory === "plush"[\s\S]*?\["plush", "giant"\]\.includes\(getProductCategorySlug\(product\)\) && matchesAnimal\(product, animalTags\)[\s\S]*?\.slice\(0, 3\)/);
	assert.doesNotMatch(desktopNavigation, /product\.availability\s*===\s*"available"/);
	assert.doesNotMatch(desktopNavigation, /viewBox="0 0 12 12"|aria-hidden="true">[›→]<\/span>/);
	assert.match(desktopNavigation, /previewCache\.current\.get\(language\)/);
	assert.match(desktopNavigation, /desktop-site-submenu--mega/);
	assert.match(desktopNavigation, /desktop-site-mega-products-grid/);
	assert.match(desktopNavigation, /desktop-site-mega-link-image/);
	assert.match(desktopNavigation, /Image src=\{submenuItem\.image\} alt="" width=\{30\} height=\{30\}/);
	assert.match(desktopNavigation, /desktop-site-mega-links--animals[\s\S]*desktop-site-mega-links--accessories/);
	assert.match(desktopNavigation, /className="desktop-site-mega-ornament" aria-hidden="true"/);
	assert.match(header, /ponyo-animation\/menu-giant-home\.webp/);
	assert.match(header, /ponyo-animation\/menu-plush-hug\.webp/);
	assert.match(header, /ponyo-animation\/menu-cushion-sleep\.webp/);
	assert.match(desktopNavigation, /Image src=\{artwork\.src\} alt="" fill/);
	assert.doesNotMatch(desktopNavigation, /JellyfishArtwork|desktop-site-mega-ornament-jellyfish/);
	for (const artwork of ["menu-giant-home.webp", "menu-plush-hug.webp", "menu-cushion-sleep.webp"]) {
		assert.equal(existsSync(new URL(`../public/images/ponyo-animation/${artwork}`, import.meta.url)), true);
	}
	assert.match(desktopNavigation, /desktop-site-submenu--personalized/);
	assert.match(
		styles,
		/\.store-header \.desktop-site-nav-group--mega\s*\{\s*position:\s*static;/,
	);
	assert.match(
		styles,
		/\.store-header \.desktop-site-submenu--mega\s*\{[^}]*width:\s*100%;[^}]*grid-template-columns:\s*minmax\(210px,\s*0\.72fr\) minmax\(0,\s*1\.8fr\);/s,
	);
	assert.match(
		styles,
		/\.store-header \.desktop-site-mega-products-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s,
	);
	assert.match(styles, /@keyframes desktop-site-mega-art-drift/);
	assert.match(styles, /@keyframes desktop-site-mega-sparkle/);
	assert.match(
		styles,
		/@media \(min-width: 1280px\)\s*\{[^}]*grid-template-columns:\s*minmax\(180px, \.68fr\) minmax\(210px, \.78fr\) minmax\(0, 1\.8fr\);/s,
	);
	assert.match(
		styles,
		/@media \(min-width: 1024px\) and \(max-width: 1279px\)\s*\{[^}]*grid-template-columns:\s*minmax\(160px, \.68fr\) minmax\(145px, \.55fr\) minmax\(0, 1\.8fr\);/s,
	);
	assert.match(styles, /\.desktop-site-mega-links--animals > div,\s*\.store-header \.desktop-site-mega-links--accessories > div\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/s);
	assert.match(styles, /\.store-header \.desktop-site-submenu--mega\s*\{[^}]*max-height:\s*min\(calc\(100dvh - 96px\), 620px\);/s);
	assert.match(styles, /@media \(min-width: 1024px\) and \(max-height: 760px\)/);
	assert.match(styles, /\.store-header \.desktop-site-mega-product:hover\s*\{[^}]*transform:\s*translateY\(-3px\);[^}]*box-shadow:/s);
	assert.match(styles, /\.store-header \.desktop-site-mega-product-image img\s*\{[^}]*object-fit:\s*contain;/s);
	assert.match(
		styles,
		/\.store-header \.desktop-site-mega-ornament-art,\s*\.store-header \.desktop-site-mega-ornament-sparkle\s*\{[^}]*animation:\s*none;/s,
	);

});

test("mobile menu puts eight illustrated animal links below new arrivals in a four-column grid", () => {
	const mobileMenu = header.slice(header.indexOf('<dialog ref={menuDialog}'));
	assert.match(mobileMenu, /menu_new_title[\s\S]*?<\/nav>\s*<section className="mobile-menu-animals"/);
	assert.match(mobileMenu, /mobile-menu-animal-grid[\s\S]*animalFilters\.slice\(1\)\.map/);
	assert.match(mobileMenu, /Image src=\{animal\.image\}/);
	assert.match(styles, /\.mobile-menu-animal-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\);/);
});

test("desktop search expands left while the wordmark moves aside with reduced-motion support", () => {
	const desktopLayout = styles.slice(
		styles.lastIndexOf(".store-header .store-header-main {\n        width: min(1680px, calc(100% - 64px));\n        min-height: 64px;"),
	);
	assert.match(desktopLayout, /\.store-header \.store-header-main \.store-search-root\s*\{[^}]*width:\s*min\(460px, 100%\);[^}]*transition:\s*width 420ms cubic-bezier/s);
	assert.match(styles, /\.store-header \.store-header-main:has\(\.store-search-root\.is-search-open:not\(\.is-compact-search-open\)\) \.store-search-root\s*\{\s*width:\s*min\(1100px, calc\(100vw - 460px\)\);/);
	assert.match(styles, /\.store-header \.store-header-main:has\(\.store-search-root\.is-search-open:not\(\.is-compact-search-open\)\) \.store-logo\s*\{\s*left:\s*clamp\(130px, 10vw, 190px\);/);
	assert.match(styles, /\.store-header \.store-header-main:has\(\.store-search-root\.is-search-open:not\(\.is-compact-search-open\)\) \.predictive-search-popover\s*\{[^}]*position:\s*absolute;[^}]*top:\s*0;[^}]*transform:\s*none;/s);
	assert.match(styles, /@media \(min-width: 1024px\) and \(prefers-reduced-motion: reduce\)/);
	assert.doesNotMatch(desktopLayout, /\.store-header-desktop-nav\s*\{[^}]*border-top:/s);
});

test("desktop header keeps the brand and navigation rows compact", () => {
	const desktopHeader = styles.slice(
		styles.lastIndexOf(".store-header .store-header-main {\n        width: min(1680px, calc(100% - 64px));"),
	);
	assert.match(desktopHeader, /\.store-header \.store-header-main\s*\{[^}]*min-height:\s*64px;[^}]*padding:\s*4px 0;/s);
	assert.match(desktopHeader, /\.store-header-desktop-nav\s*\{[^}]*min-height:\s*34px;/s);
	assert.match(desktopHeader, /\.desktop-site-navigation\s*\{[^}]*min-height:\s*34px;/s);
	assert.match(desktopHeader, /\.desktop-site-nav-trigger\s*\{[^}]*min-height:\s*34px;/s);
});
