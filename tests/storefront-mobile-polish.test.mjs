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

test("collection headers use a calm text-first hierarchy with readable mobile spacing", () => {
    const shop = read("src/app/shop/page.tsx");
    const styles = read("src/app/collection-theme.css");
    const header = shop.match(/<header className=\{`collection-heading[\s\S]*?<\/header>/)?.[0] ?? "";
    const copy = header.match(/<div className="collection-heading-copy">([\s\S]*?)<\/div>/)?.[1] ?? "";
    assert.ok(header, "collection header should exist");
    assert.ok(copy.includes('className="collection-heading-eyebrow"'));
    assert.ok(copy.indexOf('className="collection-heading-eyebrow"') < copy.indexOf("<h1>"));
    assert.equal((header.match(/src="\/ponyo-jellyfish\.svg"/g) ?? []).length, 3);
    assert.match(header, /collection-heading-mascot--main/);
    assert.match(header, /collection-heading-mascot--friend/);
    assert.match(header, /collection-heading-mascot--tiny/);
    assert.match(shop, /className="collection-heading-eyebrow"/);
    assert.match(header, /<p>\{description\}<\/p>/);
    assert.doesNotMatch(shop, /collection-heading-image|collectionImages|collectionImage\(/);
    assert.doesNotMatch(styles, /collection-heading-image/);
    assert.match(styles, /\.collection-heading-eyebrow\s*\{[^}]*color:\s*#806334;[^}]*letter-spacing:\s*\.18em;/);
    assert.match(styles, /\.collection-page \.collection-heading h1\s*\{[^}]*color:\s*inherit;[^}]*font-weight:\s*700;/);
    assert.match(styles, /\.collection-page \.collection-heading\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*box-shadow:\s*none;/);
    assert.match(styles, /\.collection-page \.collection-heading\s*\{[^}]*background:\s*transparent !important;[^}]*color:\s*#4a3530;/);
    assert.match(styles, /\.collection-page \.collection-heading-copy\s*\{[^}]*align-items:\s*center;[^}]*text-align:\s*center;/);
    assert.match(styles, /\.collection-heading-mascot\s*\{[^}]*animation:\s*collection-heading-mascot-roam 7\.6s ease-in-out infinite;/);
    assert.match(styles, /@keyframes collection-heading-mascot-roam[\s\S]*?translate3d\(var\(--mascot-drift-left\), -7px, 0\)[\s\S]*?translate3d\(var\(--mascot-drift-right\), 4px, 0\)/);
    assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.collection-heading-mascot,[\s\S]*?animation:\s*none;/);
    assert.match(styles, /\.collection-heading-eyebrow::before,\s*\.collection-heading-eyebrow::after\s*\{[^}]*border-top:\s*1px solid #b8945e;/);
    assert.match(styles, /\.collection-page \.collection-heading h1::before\s*\{[^}]*border:\s*1px solid #b48a4a;[^}]*background:\s*transparent;/);
    assert.doesNotMatch(styles, /background:\s*linear-gradient\(135deg, #3d2a20, #241812\)/);
    assert.match(styles, /\.collection-page \.collection-heading-copy>p\s*\{[^}]*color:\s*#594637;[^}]*line-height:\s*1\.7;/);
    assert.match(styles, /\.collection-page \.collection-heading\s*\{[^}]*margin:\s*10px auto 14px;/);
    assert.match(styles, /\.collection-page \.collection-heading-copy\s*\{[^}]*padding:\s*8px 0 14px;/);
    assert.match(styles, /\.collection-page \.collection-heading-copy>p\s*\{[^}]*max-width:\s*100%;[^}]*display:\s*block;[^}]*overflow:\s*visible;[^}]*-webkit-line-clamp:\s*unset;/);
    assert.match(styles, /\.collection-page \.collection-tone-cushions/);
    assert.match(styles, /\.collection-page \.collection-tone-soft-furniture/);
    const transparentHeading = styles.match(/\.collection-page \.collection-heading\s*\{[^}]*background:\s*transparent !important;[^}]*\}/);
    assert.ok(transparentHeading && transparentHeading.index > styles.lastIndexOf(".collection-page .collection-tone-trending"), "transparent heading style should override each category tone background");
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

test("mobile reservation action remains fixed on product pages", () => {
    const productStyles = read("src/app/maker-reservation.css");
    const purchasePanel = read("src/components/product/product-purchase-panel.tsx");
    assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-reserve-panel,[\s\S]*?max-height:\s*min\(72dvh, 560px\);/);
    assert.match(productStyles, /\.product-page \.product-sticky-action\s*\{[^}]*position:\s*fixed;[^}]*bottom:\s*0;/);
    assert.match(purchasePanel, /className="product-sticky-action"[\s\S]*?className="product-sticky-action-button"[\s\S]*?product\.action\.reserve_spot/);
});

test("footer starts without a blank strip and trims legal-row bottom space", () => {
    const styles = read("src/app/theme-parity-polish.css");
    assert.match(styles, /\.store-footer\s*\{\s*position:\s*relative;\s*margin-top:\s*80px;/);
    assert.match(styles, /\.footer-wave\s*\{\s*height:\s*80px;/);
    assert.match(styles, /\.store-footer\s*\{\s*margin-top:\s*56px;/);
    assert.match(styles, /\.footer-wave\s*\{\s*height:\s*56px;/);
    assert.match(styles, /\.footer-legal\s*\{\s*min-height:\s*0;\s*margin-top:\s*0;\s*padding:\s*16px 0 8px;/);
    assert.match(styles, /\.footer-legal\s*\{\s*min-height:\s*0;\s*padding:\s*16px 0 28px;[^}]*gap:\s*8px;/);
    assert.match(styles, /body:has\(\.product-page \.product-reserve-panel\) \.store-footer \.footer-inner\s*\{\s*padding-bottom:\s*12px;/);
    assert.match(styles, /body:has\(\.product-page\) \.store-footer \.footer-legal\s*\{\s*padding-bottom:\s*12px;/);
    assert.match(styles, /body:has\(\.product-page \.product-sticky-action\):not\(:has\(\.product-page \.product-reserve-panel\)\) \.store-footer \.footer-inner\s*\{\s*padding-bottom:\s*calc\(92px \+ env\(safe-area-inset-bottom\)\);/);
    assert.match(styles, /@media \(max-width: 767px\) \{\s*body:has\(\.product-page \.product-sticky-action\):not\(:has\(\.product-page \.product-reserve-panel\)\) \.store-footer \.footer-inner\s*\{\s*padding-bottom:\s*24px;/);
});

test("mobile product footer has breathing room without a pale gap before Reserve", () => {
    const productStyles = read("src/app/maker-reservation.css");
    assert.match(productStyles, /body:has\(\.product-page \.product-sticky-action\):not\(:has\(\.product-page \.product-reserve-panel\)\)\s*\{\s*padding-bottom:\s*calc\(57px \+ max\(8px, env\(safe-area-inset-bottom\)\)\);/);
    assert.match(productStyles, /body:has\(\.product-page \.product-sticky-action\):has\(\.product-page \.product-reserve-panel\)\s*\{\s*padding-bottom:\s*calc\(76px \+ env\(safe-area-inset-bottom\)\);/);
});

test("fixed mobile footer navigation is not rendered or reserved", () => {
    const header = read("src/components/layout/site-header.tsx");
    const cookieConsent = read("src/components/layout/cookie-consent-banner.tsx");
    const storefrontStyles = read("src/app/storefront.css");
    const collectionStyles = read("src/app/collection-theme.css");
    const polishStyles = read("src/app/theme-parity-polish.css");
    const productStyles = read("src/app/maker-reservation.css");
    assert.doesNotMatch(header, /mobile-tab-bar/);
    assert.doesNotMatch(cookieConsent, /mobile-tab-bar/);
    assert.doesNotMatch(storefrontStyles, /body\s*\{\s*padding-bottom:\s*66px;/);
    assert.doesNotMatch(collectionStyles, /padding-bottom:\s*calc\(84px \+ env\(safe-area-inset-bottom\)\)/);
    assert.doesNotMatch(polishStyles, /padding-bottom:\s*calc\((?:60|67)px \+ env\(safe-area-inset-bottom\)\)/);
    assert.doesNotMatch(productStyles, /padding-bottom:\s*calc\((?:67|134)px \+ env\(safe-area-inset-bottom\)\)/);
});

test("desktop and mobile menus share the same eight destinations", () => {
    const styles = read("src/app/theme-parity-polish.css");
    const navigationStyles = read("src/app/store-navigation.css");
    const header = read("src/components/layout/site-header.tsx");
    assert.match(header, /STORE_NAVIGATION\.map\(\(entry\)/);
    assert.match(header, /STORE_NAVIGATION\.map\(\(item\)/);
    assert.match(header, /className="store-header-desktop-nav">[\s\S]*<DesktopSiteNavigation/);
    assert.match(header, /className="mobile-store-navigation"/);
    assert.match(navigationStyles, /grid-template-areas:\s*"brand search spacer actions";/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-brand-group\s*\{\s*display:\s*contents;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-logo\s*\{[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/s);
    assert.match(navigationStyles, /grid-template-columns:\s*38px 36px minmax\(0, 1fr\) max-content;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-logo-mark\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger-icon\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;[^}]*flex:\s*0 0 36px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger > span:first-child\s*\{\s*display:\s*none;/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-trigger-icon\s*\{[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-actions\s*\{[^}]*display:\s*flex !important;/s);
    assert.match(navigationStyles, /grid-template-areas:\s*"menu search spacer actions";/);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-root:not\(\.is-compact-search-open\)\s*>\s*\.store-search-trigger\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-search-root:not\(\.is-compact-search-open\) \.store-search-trigger-icon\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;[^}]*flex:\s*0 0 34px;[^}]*background:\s*linear-gradient\(135deg,\s*#e1c47b,\s*#c59a4e\);/s);
    assert.match(navigationStyles, /\.store-header \.store-header-main \.store-logo\s*\{[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/s);
    assert.match(styles, /\.store-header-desktop-nav\s*\{[^}]*display:\s*flex;/);
    assert.match(header, /className="store-header-main"[\s\S]*className="store-icon-button menu-toggle"/);
    assert.doesNotMatch(header, /campaign-announcement|desktopMenuOpen/);
    assert.match(navigationStyles, /@media \(max-width: 767px\)\s*\{\s*body:has\(\.store-home\)\s*\{\s*padding-bottom:\s*0;/);
    assert.match(navigationStyles, /grid-template-columns:\s*38px 36px minmax\(0, 1fr\) max-content;[^}]*grid-template-areas:\s*"menu search spacer actions";/);
    assert.match(navigationStyles, /@media \(max-width: 360px\)[\s\S]*?grid-template-columns:\s*34px 32px minmax\(0, 1fr\) max-content;/);
    assert.match(navigationStyles, /width:\s*min\(780px, calc\(50vw - 90px\)\);/);
    assert.doesNotMatch(navigationStyles, /data-search-open\] \.store-logo\s*\{[^}]*transform:/s);
    assert.match(navigationStyles, /data-search-open\] \.predictive-search-form\s*\{[^}]*padding:\s*0 12px 0 16px;/s);
    assert.match(navigationStyles, /\.store-header-desktop-nav \.desktop-site-navigation\s*\{\s*gap:\s*clamp\(22px, 2\.2vw, 38px\);/);
});

test("the mobile search submit button is smaller while the search overlay is open", () => {
    const styles = read("src/app/theme-parity-polish.css");
    assert.match(styles, /@media \(max-width: 767px\) \{[\s\S]*?\.store-search-root\.is-compact-search-open \.predictive-submit\s*\{\s*width:\s*36px;\s*height:\s*36px;\s*flex-basis:\s*36px;/);
    assert.match(styles, /\.store-search-root\.is-compact-search-open \.predictive-submit svg\s*\{\s*width:\s*19px;\s*height:\s*19px;/);
});

test("Animals precedes Makers and storefront product cards have no outline", () => {
    const navigation = read("src/lib/store-navigation.ts");
    const editorial = read("src/app/home-editorial.css");
    const domina = read("src/app/domina-responsive.css");
    assert.match(navigation, /id: "soft-home"[\s\S]*?id: "animals"[\s\S]*?id: "makers"/);
    assert.match(editorial, /\.store-main \.shop-product-card\s*\{\s*border:\s*0;\s*background:\s*transparent;/);
    assert.match(domina, /\.domina-page \.domina-products \.shop-product-card\s*\{\s*border:\s*0;/);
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

test("homepage section titles use modern type and generous spacing on desktop and mobile", () => {
    const styles = read("src/app/home-editorial.css");
    const navigationStyles = read("src/app/store-navigation.css");
    assert.match(styles, /\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*font-family:\s*var\(--font-nunito\)/);
    assert.match(styles, /font-size:\s*clamp\(34px, 3\.4vw, 46px\);[^}]*font-weight:\s*700;[^}]*letter-spacing:\s*-\.025em;/s);
    assert.match(styles, /\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*font-size:\s*clamp\(36px, 3\.6vw, 48px\);/);
    assert.match(styles, /\.store-home \.home-live-shelf#new-arrivals \.view-all,[\s\S]*margin-top:\s*12px;/);
    assert.match(styles, /\.store-home p:not\(\.eyebrow\)\s*\{\s*line-height:\s*1\.85 !important;/);
    assert.match(styles, /#new-arrivals,[\s\S]*padding-block:\s*clamp\(76px, 8vw, 108px\);/);
    assert.match(styles, /\.store-home #new-arrivals \.section-head\s*\{\s*margin-bottom:\s*28px;/);
    assert.match(styles, /\.store-home #new-arrivals \.section-head \.eyebrow\s*\{\s*margin-bottom:\s*18px;/);
    assert.match(styles, /\.store-home #new-arrivals \.section-sub\s*\{\s*margin-top:\s*clamp\(18px, 2vw, 26px\);\s*line-height:\s*1\.9 !important;/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*font-size:\s*clamp\(28px, 7vw, 36px\);[\s\S]*padding-block:\s*clamp\(64px, 14vw, 82px\);/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*?font-size:\s*clamp\(30px, 7\.5vw, 39px\);/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.home-live-shelf#new-arrivals \.view-all,[\s\S]*?margin-top:\s*8px;/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home #new-arrivals \.section-head\s*\{\s*margin-bottom:\s*20px;[^}]*\}\s*\.store-home #new-arrivals \.section-head \.eyebrow\s*\{\s*margin-bottom:\s*14px;[^}]*\}\s*\.store-home #new-arrivals \.section-sub\s*\{\s*margin-top:\s*16px;/);
    assert.match(styles, /\.store-main \.shop-product-card\s*\{\s*border:\s*0;\s*background:\s*transparent;/);
    assert.match(styles, /\.store-home > \.lifestyle-break\s*\{[^}]*min-height:\s*clamp\(340px, 34vw, 460px\);[^}]*margin-block:\s*clamp\(24px, 3vw, 42px\);/s);
    const dominaStyles = read("src/app/domina-responsive.css");
    assert.match(dominaStyles, /\.domina-page \.domina-products \.shop-product-card\s*\{[^}]*background:\s*transparent;/s);
    assert.match(navigationStyles, /\.mobile-store-navigation-group\s*\{\s*padding-block:\s*3px;/);
});

test("How it works copy matches section typography and keeps static accents", () => {
    const component = read("src/components/home/home-how-it-works.tsx");
    const styles = read("src/app/home-editorial.css");
    assert.match(component, /number:\s*"01"/);
    assert.match(component, /home-how-step-index" aria-hidden="true">\{step\.number\}/);
    assert.doesNotMatch(component, /home-how-step-sparkle/);
    assert.match(styles, /\.home-how-step strong::before\s*\{[^}]*background:\s*linear-gradient\(90deg, #c49a5b, #e9d49e 62%, transparent\);[^}]*content:\s*"";/s);
    assert.match(styles, /\.home-how-step--reserve strong::before\s*\{[^}]*#d98267/);
    assert.doesNotMatch(styles, /home-how-title-line|home-how-sparkle-drift|home-how-step-sparkle/);
    assert.match(styles, /\.store-home \.home-how-it-works \.section-head > div\s*\{\s*width:\s*100%;[^}]*align-items:\s*center;[^}]*text-align:\s*center;/s);
    assert.match(styles, /\.store-home \.home-how-it-works \.section-title::before\s*\{[^}]*background:\s*#b78b45;/);
    const xlStyles = read("src/app/theme-parity-polish.css");
    assert.match(styles, /\.store-home \.home-how-it-works \.section-sub\s*\{[^}]*max-width:\s*44ch;[^}]*margin:\s*14px auto 0;[^}]*color:\s*#80664c;[^}]*font-size:\s*14px;[^}]*line-height:\s*1\.85;[^}]*text-wrap:\s*balance;/s);
    assert.match(xlStyles, /\.store-home #domina-products \.section-sub\s*\{[^}]*font-size:\s*14px;/s);
    assert.match(styles, /\.home-how-steps\s*\{\s*margin:\s*clamp\(38px, 4vw, 48px\) 0 0;/);
    assert.match(styles, /\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*?\.store-home \.home-how-it-works \.section-title\s*\{\s*font-size:\s*clamp\(36px, 3\.6vw, 48px\);/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.home-how-it-works \.section-sub\s*\{\s*margin-top:\s*14px;[^}]*font-size:\s*14px;[^}]*line-height:\s*1\.75;/s);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.home-live-shelf#new-arrivals \.section-title,[\s\S]*?\.store-home \.home-how-it-works \.section-title\s*\{\s*font-size:\s*clamp\(30px, 7\.5vw, 39px\);/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.home-how-steps\s*\{\s*margin-top:\s*34px;/);
    assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.store-home \.home-live-shelf#best-sellers\s*\{\s*padding-bottom:\s*clamp\(48px, 5\.2vw, 70px\);[\s\S]*?\.store-home \.home-how-it-works\s*\{\s*padding-block:\s*clamp\(38px, 4\.2vw, 56px\);[\s\S]*?\.store-home \.home-live-shelf#domina-products\s*\{\s*padding-top:\s*clamp\(48px, 5\.2vw, 70px\);/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.store-home \.home-how-it-works\s*\{\s*padding-block:\s*clamp\(54px, 13vw, 68px\);/);
});

test("Categories is mobile-only and the desktop menu covers its destinations", () => {
    const styles = read("src/app/store-navigation.css");
    const page = read("src/app/collections/page.tsx");
    assert.match(styles, /@media \(min-width: 768px\)[\s\S]*?\.collections-landing-page \.collections-landing\s*\{\s*display:\s*none;/);
    assert.match(styles, /\.collections-mobile-directory,\s*\.collections-desktop-note\s*\{\s*display:\s*none;/);
    assert.match(styles, /@media \(max-width: 767px\)[\s\S]*?\.collections-mobile-directory\s*\{[^}]*display:\s*grid;/);
    assert.match(page, /STORE_NAVIGATION\.map/);
});
