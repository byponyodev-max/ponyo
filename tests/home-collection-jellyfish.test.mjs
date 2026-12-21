import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("legacy global jellyfish layers remain absent from non-home sections", () => {
	const home = read("../src/app/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const siteFrame = read("../src/components/layout/site-frame.tsx");
	const styles = read("../src/app/theme-parity-polish.css");
	const forMakers = read("../src/app/for-makers/page.tsx");
	const makerProfile = read("../src/app/makers/[slug]/page.tsx");
	const sizeGuide = read("../src/app/size-guide/page.tsx");
	const faq = read("../src/app/pages/[slug]/page.tsx");
	const heroStyles = read("../src/app/maker-reservation.css");
	const faqStyles = read("../src/app/collection-theme.css");

	assert.match(home, /<SiteFrame className="store-home">/);
	assert.match(shop, /className=\{`store-page collection-page/);
	assert.doesNotMatch(siteFrame, /page-jellyfish-accent|showPageJellyfish/);
	assert.doesNotMatch(home, /home-marketplace-jellyfish/);
	assert.doesNotMatch(shop, /collection-heading-ornament|collection-heading-gold-jellyfish/);
	assert.doesNotMatch(styles, /home-marketplace-jellyfish|page-jellyfish-accent|page-jellyfish-float/);
	assert.doesNotMatch(forMakers, /maker-hero-jellyfish/);
	assert.doesNotMatch(makerProfile, /maker-profile-jellyfish--silver/);
	assert.doesNotMatch(sizeGuide, /size-guide-page-jellyfish--silver/);
	assert.doesNotMatch(faq, /faq-jellyfish--gold"/);
	assert.doesNotMatch(heroStyles, /maker-hero-jellyfish|maker-mascot-peek|maker-profile-jellyfish--silver|size-guide-page-jellyfish--silver/);
	assert.doesNotMatch(faqStyles, /\.faq-page \.faq-jellyfish--gold\s*\{/);
});

test("only the all-collection page gets subtle, non-interactive cream jellyfish", () => {
	const alias = read("../src/app/collections/[slug]/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const artwork = read("../src/components/home/jellyfish-artwork.tsx");
	const styles = read("../src/app/collection-theme.css");

	assert.match(alias, /showAllCollectionJellyfish:\s*slug === "all"/);
	assert.match(shop, /showAllCollectionJellyfish\?: boolean/);
	assert.match(shop, /showAllCollectionJellyfish && <div className="collection-all-jellyfish-field" aria-hidden="true">/);
	assert.equal([...shop.matchAll(/collection-all-jellyfish-floater--(?:one|two|three)/g)].length, 3);
	assert.match(shop, /tone="cream"/);
	assert.match(artwork, /cream: \{ light:/);
	assert.match(styles, /\.collection-page--all-with-jellyfish > \.collection-all-jellyfish-field\s*\{[^}]*pointer-events:\s*none;/s);
	assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.collection-all-jellyfish-floater,[\s\S]*?animation:\s*none;/);
});

test("the homepage Ponyo XL shelf has a localized description and CJK-safe heading sizes", () => {
	const home = read("../src/app/page.tsx");
	const shelf = read("../src/components/product/product-shelf.tsx");
	const translations = read("../src/locales/app-translations.ts");
	const typography = read("../src/app/localized-typography.css");

	assert.match(home, /id="domina-products"[^>]*title="Ponyo XL"[^>]*description="Meet plush pieces 70 cm and up, made for oversized hugs and cozy corners\."/);
	assert.match(translations, /"home\.domina_shelf\.description": "Meet plush pieces 70 cm and up,\\nmade for oversized hugs and cozy corners\."/);
	assert.match(read("../src/app/theme-parity-polish.css"), /\.store-home #domina-products \.section-sub\s*\{[^}]*white-space:\s*pre-line;/s);
	assert.equal([...translations.matchAll(/"home\.domina_shelf\.title": "Ponyo XL"/g)].length, 6);
	assert.match(shelf, /id === "domina-products"[\s\S]*description: "home\.domina_shelf\.description"/);
	assert.equal([...translations.matchAll(/"home\.domina_shelf\.description":/g)].length, 6);
	assert.match(typography, /html:lang\(ja\)/);
	assert.match(typography, /html:lang\(ko\)/);
	assert.match(typography, /html:lang\(zh-CN\)/);
	assert.match(typography, /font-size: clamp\(1\.75rem, 4\.2vw, 3rem\) !important/);
	assert.match(typography, /line-height: 1\.25 !important/);
});

test("three Ponyo jellyfish float on separate homepage paths without blocking content", () => {
	const home = read("../src/app/page.tsx");
	const styles = read("../src/app/theme-parity-polish.css");

	assert.match(home, /className="home-jellyfish-float-field" aria-hidden="true"/);
	assert.equal([...home.matchAll(/src="\/ponyo-jellyfish\.svg"/g)].length, 3);
	assert.match(styles, /\.store-home \.home-jellyfish-float-field\s*\{[^}]*position:\s*fixed;[^}]*pointer-events:\s*none;/s);
	assert.match(styles, /\.home-jellyfish-floater--friend\s*\{[^}]*opacity:\s*\.42;[^}]*home-jellyfish-roam-friend 53s ease-in-out -31s infinite;/);
	assert.match(styles, /\.home-jellyfish-floater--tiny\s*\{[^}]*opacity:\s*\.3;[^}]*home-jellyfish-roam-tiny 71s ease-in-out -45s infinite;/);
	assert.match(styles, /@keyframes home-jellyfish-roam\s*\{[\s\S]*translate3d\(6vw, 17vh[\s\S]*translate3d\(88vw, 23vh[\s\S]*translate3d\(18vw, 29vh/);
	assert.match(styles, /@keyframes home-jellyfish-roam-friend\s*\{[\s\S]*translate3d\(87vw, 44vh[\s\S]*translate3d\(12vw, 55vh/);
	assert.match(styles, /@keyframes home-jellyfish-roam-tiny\s*\{[\s\S]*translate3d\(13vw, 72vh[\s\S]*translate3d\(88vw, 84vh/);
	assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.store-home \.home-jellyfish-float-field\s*\{[^}]*display:\s*none;/s);
});
