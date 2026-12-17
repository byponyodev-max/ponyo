import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("rare drop links open the dedicated localized newsletter signup page", () => {
    const footer = read("src/components/layout/site-footer.tsx");
    const header = read("src/components/layout/site-header.tsx");
    const productGrid = read("src/components/product/product-grid.tsx");
    const newsletter = read("src/components/layout/newsletter-panel.tsx");
    const page = read("src/app/rare-alerts/page.tsx");
    assert.match(footer, /"home\.footer\.drops",\s*"Rare drop alerts",\s*"\/rare-alerts"/);
    assert.doesNotMatch(header, /home\.announce_3|className="store-ticker"/);
    assert.match(productGrid, /key: "drops", href: "\/rare-alerts"/);
    assert.match(page, /<NewsletterPanel rareAlerts \/>/);
    assert.match(newsletter, /store-newsletter--rare-alerts/);
    assert.match(newsletter, /ponyoApi\.subscribeNewsletter/);
});

test("Rare Alerts has generous header spacing and an animated gold jellyfish", () => {
    const newsletter = read("src/components/layout/newsletter-panel.tsx");
    const styles = read("src/app/footer-experience.css");
    assert.match(newsletter, /JellyfishArtwork id="rare-alerts-feature" tone="gold"/);
    assert.match(styles, /\.rare-alerts-page\s*\{[^}]*padding-block:\s*clamp\(54px/);
    assert.match(styles, /@keyframes rare-alerts-jellyfish-drift/);
    assert.match(styles, /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.rare-alerts-jellyfish\s*\{[^}]*animation:\s*none;/);
});

test("About Ponyo uses ornate gold accents throughout the page", () => {
    const styles = read("src/app/footer-experience.css");
    assert.match(styles, /\.about-page \.about-hero::before\s*\{[^}]*border:\s*1px solid rgb\(185 145 65 \/ 30%\);/);
    assert.match(styles, /\.about-page \.about-eyebrow\s*\{[^}]*border:\s*1px solid #c6a45e;/);
    assert.match(styles, /\.about-page \.about-promise-grid article > span\s*\{[^}]*background:\s*linear-gradient\(145deg, #fff5d5, #dfc27c\);/);
    assert.match(styles, /\.about-page \.about-closing\s*\{[^}]*linear-gradient\(120deg, #35261d, #4a3728 55%, #302219\)/);
});

test("collection headers use an editorial eyebrow and retain their artwork on mobile", () => {
    const shop = read("src/app/shop/page.tsx");
    const styles = read("src/app/collection-theme.css");
    const header = shop.match(/<header className=\{`collection-heading[\s\S]*?<\/header>/)?.[0] ?? "";
    assert.ok(header, "collection header should exist");
    assert.ok(header.indexOf('className="collection-heading-eyebrow"') < header.indexOf('<div className="collection-heading-copy">'));
    assert.match(shop, /className="collection-heading-eyebrow"/);
    assert.match(shop, /className="collection-heading-image-stamp"/);
    assert.match(shop, /collection-heading-image/);
    assert.match(styles, /\.collection-heading-eyebrow\s*\{[^}]*position:\s*absolute;[^}]*top:\s*24px;[^}]*right:\s*28px;/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.collection-page \.collection-heading-image\s*\{[^}]*display:\s*block;/);
    assert.match(styles, /\.collection-page \.collection-tone-cushions/);
    assert.match(styles, /\.collection-page \.collection-tone-soft-furniture/);
    assert.match(styles, /\.collection-page \.collection-tone-new-arrivals[\s\S]*?linear-gradient\(120deg, #f2e3cc, #e4cba7 60%, #d0ad7b\)/);
    assert.match(styles, /\.collection-heading-image-stamp\s*\{[^}]*border:\s*1px solid rgb\(246 226 183 \/ 76%\);/);
});

test("mobile product gallery meets the header and detail accordions have no white cards", () => {
    const styles = read("src/app/maker-reservation.css");
    const headerStyles = read("src/app/theme-parity-polish.css");
    const headerBaseStyles = read("src/app/theme-parity.css");
    assert.match(headerBaseStyles, /\.store-header\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/s);
    assert.doesNotMatch(headerStyles, /body:has\(\.store-header\.is-mobile-sticky\) \.store-main\s*\{/);
    assert.doesNotMatch(styles, /body:has\(\.product-page\) \.store-main\.product-page\s*\{\s*padding-top:\s*0;/);
    assert.match(styles, /\.product-page \.product-details-accordion\s*\{[^}]*width:\s*100%;[^}]*background:\s*transparent;/);
    assert.match(styles, /\.product-page \.product-details-accordion details,\s*\.product-page \.product-details-accordion details\[open\]\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/);
});

test("mobile reservation footer replaces global quick navigation on product pages", () => {
    const productStyles = read("src/app/maker-reservation.css");
    const purchasePanel = read("src/components/product/product-purchase-panel.tsx");
    assert.match(productStyles, /body:has\(\.product-page \.mobile-sticky-purchase--reservation\) \.mobile-tab-bar\s*\{\s*display:\s*none;/);
    assert.match(productStyles, /body:has\(\.product-page \.mobile-sticky-purchase--reservation\)\s*\{\s*padding-bottom:\s*calc\(76px \+ env\(safe-area-inset-bottom\)\);/);
    assert.match(productStyles, /\.product-page \.mobile-sticky-purchase--reservation\s*\{[^}]*bottom:\s*0;/);
    assert.match(purchasePanel, /mobile-sticky-purchase--reservation[\s\S]*?static\.product\.home[\s\S]*?product\.action\.reserve_spot/);
});

test("mobile quick navigation has home, all plush, and category links", () => {
    const header = read("src/components/layout/site-header.tsx");
    const styles = read("src/app/storefront.css") + read("src/app/theme-parity.css") + read("src/app/theme-parity-polish.css");
    const navStart = header.indexOf('<nav className="mobile-tab-bar"');
    const navEnd = header.indexOf("</nav>", navStart);
    const nav = header.slice(navStart, navEnd);
    assert.ok(navStart >= 0 && navEnd > navStart);
    assert.deepEqual([...nav.matchAll(/<Link href="([^"]+)"/g)].map((match) => match[1]), ["/", "/collections/all", "/collections"]);
    assert.match(nav, /t\("tabbar\.all", "All"\)/);
    assert.match(nav, /<PonyoGlyph \/>/);
    assert.doesNotMatch(nav, /new-arrivals|mobile-cart-tab|mobile-account-tab/);
    assert.match(styles, /\.mobile-tab-bar\s*\{[^}]*grid-template-columns:\s*repeat\(3,/s);
    const ponyoGlyph = header.slice(header.indexOf("function PonyoGlyph"), header.indexOf("function useWishlistCount"));
    assert.match(ponyoGlyph, /fill="none"/);
    assert.match(ponyoGlyph, /stroke="currentColor"/);
    assert.match(ponyoGlyph, /strokeWidth="3"/);
    assert.doesNotMatch(ponyoGlyph, /<circle|M22 29/);
    assert.doesNotMatch(ponyoGlyph, /fill="#[a-f0-9]{3,}/i);
    assert.match(styles, /\.mobile-tab-bar \.tab-icon--all\s*\{[^}]*color:\s*#a58551;/);
});

test("mobile navigation footer uses a consistent espresso-and-gold finish", () => {
    const styles = read("src/app/theme-parity-polish.css");
    const footer = styles.slice(styles.lastIndexOf(".mobile-tab-bar {"));
    assert.match(footer, /border-top-color:\s*#d7c69d;/);
    assert.match(footer, /background:\s*linear-gradient\(180deg,\s*#fffdfa,\s*#f8f3e8\);/);
    assert.match(footer, /mobile-tab-bar a\[aria-current="page"\][\s\S]*?color:\s*#493726;/);
    assert.match(footer, /background:\s*linear-gradient\(90deg,\s*#d6c18a,\s*#9d7c40\);/);
});

test("home icon is slightly larger than the other mobile navigation icons", () => {
    const styles = read("src/app/theme-parity-polish.css");
    assert.match(styles, /\.mobile-tab-bar a:first-child \.tab-icon\s*\{[^}]*width:\s*26px;[^}]*height:\s*26px;[^}]*font-size:\s*26px;/);
});

test("desktop and mobile navigation share the same seven destinations", () => {
    const styles = read("src/app/theme-parity-polish.css");
    const navigationStyles = read("src/app/store-navigation.css");
    const header = read("src/components/layout/site-header.tsx");
    assert.match(header, /STORE_NAVIGATION\.map\(\(entry\)/);
    assert.match(header, /STORE_NAVIGATION\.map\(\(item\)/);
    assert.match(header, /className="store-header-desktop-nav">[\s\S]*<DesktopSiteNavigation/);
    assert.match(header, /className="mobile-store-navigation"/);
    assert.match(navigationStyles, /grid-template-areas:\s*"brand spacer search actions";/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-brand-group\s*\{\s*display:\s*contents;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-logo\s*\{[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/s);
    assert.match(navigationStyles, /grid-template-columns:\s*38px minmax\(0, 1fr\) 40px max-content;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger\s*\{[^}]*width:\s*40px;[^}]*height:\s*40px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger > span:first-child\s*\{\s*display:\s*none;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger-icon\s*\{[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-actions\s*\{[^}]*display:\s*flex !important;/s);
    assert.match(navigationStyles, /grid-template-areas:\s*"menu brand search actions";/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-root:not\(\.is-compact-search-open\)\s*>\s*\.store-search-trigger\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-root:not\(\.is-compact-search-open\) \.store-search-trigger-icon\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;[^}]*flex:\s*0 0 34px;[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-brand-group\s*\{[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/s);
    assert.match(styles, /\.store-header-desktop-nav\s*\{[^}]*display:\s*flex;/);
    assert.match(header, /className="store-header-main"[\s\S]*className="store-icon-button menu-toggle"/);
    assert.doesNotMatch(header, /campaign-announcement|desktopMenuOpen/);
    assert.match(styles, /body\s*\{[^}]*padding-bottom:\s*calc\(67px \+ env\(safe-area-inset-bottom\)\);/);
    assert.match(styles, /\.mobile-tab-bar\s*\{[^}]*position:\s*fixed;[^}]*bottom:\s*0;[^}]*display:\s*grid;/);
});

test("header hover feedback is limited to hover-capable pointers", () => {
    const storefrontStyles = read("src/app/storefront.css");
    const navigationStyles = read("src/app/store-navigation.css");
    assert.match(storefrontStyles, /@media \(hover:\s*hover\) and \(pointer:\s*fine\)\s*\{\s*\.store-icon-button:hover\s*\{/);
    assert.match(navigationStyles, /@media \(hover:\s*hover\) and \(pointer:\s*fine\)\s*\{\s*\.wishlist-header-button:hover\s*\{/);
    assert.match(navigationStyles, /\.wishlist-header-button:focus-visible\s*\{[^}]*color:\s*#f2c56c;/);
});

test("mobile menu footer keeps gold details without the mascot or tagline", () => {
    const header = read("src/components/layout/site-header.tsx");
    const navigationStyles = read("src/app/store-navigation.css");
    const translations = read("src/locales/app-translations.ts");
    assert.match(header, /className="mobile-menu-ornament"[\s\S]*mobile-menu-ornament-sparkle--one/);
    assert.doesNotMatch(header, /mobile-menu-ornament-tagline|mobile-menu-ornament-mascot|mobile-menu-ornament-shadow/);
    assert.doesNotMatch(navigationStyles, /mobile-menu-ornament-tagline|mobile-menu-ornament-mascot|mobile-menu-ornament-shadow|mobile-menu-float|mobile-menu-shadow/);
    assert.doesNotMatch(translations, /navigation\.store\.menu_tagline/);
});

test("Categories is mobile-only and the desktop menu covers its destinations", () => {
    const styles = read("src/app/store-navigation.css");
    const page = read("src/app/collections/page.tsx");
    assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.collections-landing-page \.collections-landing\s*\{\s*display:\s*none;/);
    assert.match(styles, /\.collections-mobile-directory,\s*\.collections-desktop-note\s*\{\s*display:\s*none;/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.collections-mobile-directory\s*\{[^}]*display:\s*grid;/);
    assert.match(page, /STORE_NAVIGATION\.map/);
});
