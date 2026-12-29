import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const productPage = read("src/app/products/[id]/page.tsx");
const purchasePanel = read("src/components/product/product-purchase-panel.tsx");
const productCommunity = read("src/components/product/product-community.tsx");
const productStyles = read("src/app/maker-reservation.css");
const translationSource = read("src/locales/app-translations.ts");
const translationContext = { exports: {} };
vm.runInNewContext(
	ts.transpileModule(translationSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText,
	translationContext,
);
const appTranslations = translationContext.exports.appTranslations;

test("the product first screen includes maker, localized measurements, delivery month, and number made", () => {
	const layoutEnd = productPage.indexOf("</section>", productPage.indexOf('className="product-detail-layout"'));
	assert.ok(layoutEnd >= 0, "the image and purchase layout is present");
	assert.doesNotMatch(productPage, /product-proof-in-gallery|product-proof-title|product\.proof\.size_guide/);
	assert.match(productPage, /<ProductGallery title=\{product\.name\} images=\{productImages\} productSlug=\{product\.slug\} \/>/);
	assert.match(purchasePanel, /<h1>\{productName\}<\/h1>/);
	assert.match(purchasePanel, /formatPrice\(price, currency\)/);
	assert.match(purchasePanel, /product\.first_screen\.maker/);
	assert.match(purchasePanel, /className="product-first-screen-facts"/);
	assert.doesNotMatch(purchasePanel, /product-status-badges|product\.status\.(available|unavailable|coming_soon)/);
	assert.match(purchasePanel, /product\.dimensions/);
	assert.match(purchasePanel, /product\.weightGrams/);
	assert.match(purchasePanel, /product\.estimatedDeliveryDate/);
	assert.match(purchasePanel, /product\.editionCount/);
	assert.match(purchasePanel, /selectedVariantHasFacts/);
	assert.match(purchasePanel, /selectedVariant\.weightGrams/);
	assert.match(purchasePanel, /selectedVariant\.estimatedDeliveryDate/);
	assert.match(purchasePanel, /selectedVariant\.editionCount/);
	assert.match(purchasePanel, /className="product-first-screen-facts-wrap"/);
	assert.match(purchasePanel, /className="product-first-screen-reader" aria-hidden="true"/);
	assert.match(purchasePanel, /reading-book\.gif/);
	assert.match(purchasePanel, /width=\{38\} height=\{34\} unoptimized/);
	assert.match(productPage, /product\.materials &&/);
	assert.match(purchasePanel, /product\.action\.reserve_spot/);
	assert.match(purchasePanel, /Intl\.DateTimeFormat\(language, \{ month: "short", year: "numeric", timeZone: "UTC" \}\)/);

	for (const locale of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of [
			"product.first_screen.maker",
			"product.first_screen.size_cm",
			"product.first_screen.weight",
			"product.first_screen.delivery_month",
			"product.first_screen.number_made",
			"product.first_screen.not_provided",
			"product.action.preorder",
			"product.action.reserve_spot",
			"product.more_from_maker",
			"product.reserve.thank_you_eyebrow",
			"product.reserve.thank_you_title",
			"product.reserve.thank_you_body",
			"product.details.materials",
			"product.details.care_label",
			"product.options.size_guide",
		]) {
			assert.ok(appTranslations[locale][key]?.trim(), `Missing ${locale}:${key}`);
		}
	}
	assert.equal(appTranslations.en["product.first_screen.delivery_month"], "Estimated delivery month");
	assert.equal(appTranslations.en["product.action.preorder"], "Order");
});

test("product pages omit the size guide link while maker attribution keeps its destination", () => {
	assert.doesNotMatch(purchasePanel, /product-size-guide-link|href="\/size-guide"/);
	assert.match(purchasePanel, /product\.makerSlug \? <Link className="product-maker-link" href=\{`\/makers\/\$\{encodeURIComponent\(product\.makerSlug\)\}`\}/);
	assert.match(productStyles, /\.product-maker-attribution \.product-maker-link\s*\{[^}]*text-decoration: underline/);
});

test("the product summary places maker and price before option selectors and hides single-value color and size pickers", () => {
	const pricePosition = purchasePanel.indexOf('className="product-detail-price"');
	const optionsPosition = purchasePanel.indexOf('className="product-option-fields"');
	const makerPosition = purchasePanel.indexOf('className="product-maker-attribution"');
	assert.ok(makerPosition < pricePosition && pricePosition < optionsPosition);
	assert.match(purchasePanel, /const visibleOptionGroups = visibleProductOptionGroups\(optionGroups\)/);
	assert.match(purchasePanel, /getProductOptionKind\(name\) === "color"/);
	assert.match(purchasePanel, /groupProductVariantOptions\(product\.variants \?\? \[\]\)/);
	assert.match(purchasePanel, /productOptionValuesMatch\(name, candidate, selected\)/);
	assert.match(purchasePanel, /productVariantHasOption\(variant\.options, name, value\)/);
	assert.match(purchasePanel, /productColorFill\(value\)/);
	assert.doesNotMatch(purchasePanel, /singleColorOption|singleColorValue|product-single-color/);
	assert.match(purchasePanel, /formatCompactDimensions\(fact\.value\)/);
});

test("product content follows the requested story, care, maker shelf, and same-category order", () => {
	const positions = [
		productPage.indexOf('className="product-detail-layout"'),
		productPage.indexOf('className="product-brand-story"'),
		productPage.indexOf('className="product-materials-care"'),
		productPage.indexOf('className="product-more-from-maker'),
		productPage.indexOf('className="related-products'),
	];
	assert.ok(positions.every((position) => position >= 0));
	assert.ok(positions.every((position, index) => index === 0 || positions[index - 1] < position));
	assert.equal((productPage.match(/className="product-brand-story"/g) ?? []).length, 1);
	assert.match(productPage, /href=\{`\$\{makerHref\}#maker-collection-title`\}/);
	assert.match(productPage, /translationKey="home\.see_all" fallback="See all →"/);
	assert.match(productPage, /item\.makerSlug === product\.makerSlug/);
	assert.match(productPage, /selectRelatedProducts\(products, product\)/);
	assert.doesNotMatch(productPage, /className="product-details-accordion"/);
});

test("the desktop maker shelf keeps compact, consistently sized cards in one row", () => {
	assert.match(productPage, /<ProductGrid products=\{makerProducts\} className="product-more-from-maker-grid" \/>/);
	assert.match(productStyles, /@media \(min-width: 1024px\) \{\s*\.product-page \.product-more-from-maker-grid\s*\{[^}]*display: flex;[^}]*flex-wrap: nowrap;[^}]*justify-content: center;/);
	assert.match(productStyles, /\.product-page \.product-more-from-maker-grid > \.product-card-item\s*\{[^}]*max-width: 220px;[^}]*flex: 1 1 0;/);
	assert.match(productStyles, /\.product-page \.product-more-from-maker-grid \.shop-product-card\s*\{[^}]*height: 100%;[^}]*display: flex;[^}]*flex-direction: column;/);
	assert.match(productStyles, /\.product-page \.product-more-from-maker-grid \.shop-product-title\s*\{[^}]*height: 40px;[^}]*-webkit-line-clamp: 2;/);
	assert.match(productStyles, /\.product-page \.product-more-from-maker-grid \.shop-product-bottom\s*\{[^}]*margin-top: auto;/);
});

test("product detail sections share a centered desktop width and roomier vertical rhythm", () => {
	assert.match(productStyles, /\.product-page\s*\{\s*--product-section-width: min\(1240px, calc\(100% - 72px\)\);\s*--product-section-gap: clamp\(64px, 5vw, 76px\);/);
	assert.match(productStyles, /@media \(min-width: 768px\)\s*\{\s*\.product-page \.product-detail-layout\s*\{\s*width: var\(--product-section-width\);\s*margin-left: auto;\s*margin-right: auto;/);
	assert.match(productStyles, /\.product-page \.product-brand-story,\s*\.product-page \.product-materials-care,\s*\.product-page \.product-more-from-maker,\s*\.product-page \.product-reviews,\s*\.product-page \.related-products\s*\{\s*width: var\(--product-section-width\);\s*margin-left: auto;\s*margin-right: auto;/);
	assert.match(productStyles, /\.product-page \.product-brand-story\s*\{\s*min-height: 196px;\s*margin-top: var\(--product-section-gap\);/);
	assert.match(productStyles, /\.product-page \.product-materials-care,\s*\.product-page \.product-more-from-maker,\s*\.product-page \.product-reviews,\s*\.product-page \.related-products\s*\{\s*margin-top: var\(--product-section-gap\);/);
	assert.match(productStyles, /@media \(max-width: 767px\)\s*\{\s*\.product-page\s*\{\s*--product-section-width: calc\(100% - 32px\);\s*--product-section-gap: 48px;/);
});

test("desktop gallery and product details stretch to equal natural heights without an inner scrollbar", () => {
	const desktopProductStyles = productStyles.slice(productStyles.lastIndexOf("@media (min-width: 1024px)"));
	assert.match(desktopProductStyles, /\.product-page \.product-detail-layout\s*\{\s*height: auto;\s*grid-template-columns: minmax\(0, \.88fr\) minmax\(0, 1\.12fr\);\s*align-items: stretch;/);
	assert.match(desktopProductStyles, /\.product-page \.product-gallery-column\s*\{\s*height: 100%;\s*min-height: 0;\s*align-content: stretch;/);
	assert.match(desktopProductStyles, /\.product-page \.product-gallery-hero\s*\{\s*height: 100%;\s*min-height: 0;/);
	assert.match(desktopProductStyles, /\.product-page \.product-image-caption\s*\{\s*margin: 0;\s*padding: 8px 12px;\s*position: absolute;\s*bottom: 16px;\s*left: 16px;/);
	assert.match(desktopProductStyles, /\.product-page \.product-gallery-stage\s*\{\s*min-height: 0;\s*flex: 1 1 auto;/);
	assert.match(desktopProductStyles, /\.product-page \.product-gallery-track,\s*\.product-page \.product-gallery-slide,\s*\.product-page \.product-gallery-zoom\s*\{\s*height: 100%;\s*min-height: 0;/);
	assert.match(desktopProductStyles, /\.product-page \.product-detail-copy\s*\{\s*height: auto;\s*min-height: 0;\s*overflow: visible;/);
	assert.doesNotMatch(desktopProductStyles, /overflow-y:\s*auto|height:\s*min\(740px/);
	assert.match(desktopProductStyles, /\.product-page \.product-short-description,\s*\.product-page \.product-trust\s*\{\s*display: none;/);
});

test("the only purchase action is fixed at the viewport bottom and checkout stays disabled", () => {
	assert.match(purchasePanel, /className="product-sticky-action"/);
	assert.match(purchasePanel, /product\.action\.preorder/);
	assert.match(purchasePanel, /product\.action\.reserve_spot/);
	assert.match(purchasePanel, /disabled=\{readyForPreorder \? !storefrontFeatures\.commerce \|\| previewOnly : !reservePanelAvailable\}/);
	assert.match(purchasePanel, /product\.first_screen\.delivery_month/);
	assert.doesNotMatch(purchasePanel, /product-purchase-actions|mobile-sticky-purchase/);
	assert.match(productPage, /<ProductReservePanel/);
	assert.match(productCommunity, /ponyoApi\.submitProductReservation/);
	assert.match(productCommunity, /ponyoApi\.submitProductInterest/);
	assert.match(productCommunity, /PonyoSelect/);
	assert.match(productStyles, /\.product-page \.product-sticky-action \{\s*position: fixed/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel,/);
	assert.match(productStyles, /\.product-page:has\(\.product-reserve-panel\) \.product-sticky-action\s*\{\s*display: none;/);
	assert.match(productStyles, /\.product-page:has\(\.product-reserve-panel\) \.product-reserve-panel\s*\{\s*bottom: calc\(16px \+ env\(safe-area-inset-bottom\)\);/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page:has\(\.product-reserve-panel\) \.product-reserve-panel\s*\{\s*bottom: calc\(12px \+ env\(safe-area-inset-bottom\)\);/);
	assert.match(productStyles, /\.product-page \.product-sticky-action-button\s*\{[^}]*linear-gradient\(135deg, #3b2b21, #5a422d\)/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel > header > div\s*\{[^}]*background: transparent;[^}]*box-shadow: none;/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel:has\(\.product-reserve-success\) > header\s*\{[^}]*justify-content: center;[^}]*text-align: center;/);
	assert.match(productStyles, /\.product-page \.product-reserve-success\s*\{[^}]*border-top: 1px solid #e8dfcd;[^}]*text-align: center;/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel,\s*\.product-page #product-reservation\.product-reserve-panel,\s*\.product-page #product-interest\.product-reserve-panel\s*\{[^}]*border: 1px solid #c9b987;[^}]*0 0 0 2px rgb\(178 156 112 \/ 8%\)/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel \.product-review-submit\s*\{[^}]*min-height: 50px;[^}]*linear-gradient\(135deg, #3b2b21, #5a422d\)/);
});

test("reservation panel submit centers its label and hides the decorative star", () => {
	assert.match(productStyles, /\.product-page \.product-reserve-panel \.product-review-submit\s*\{[^}]*display: flex;[^}]*justify-content: center;[^}]*text-align: center;/);
	assert.match(productStyles, /\.product-page \.product-reserve-panel \.product-review-submit::after\s*\{\s*display: none;/);
});

test("maker spotlight foregrounds the maker with a restrained warm card", () => {
	assert.match(productPage, /const makerInitial = makerName\.trim\(\)\.charAt\(0\)\.toUpperCase\(\) \|\| "M"/);
	assert.match(productPage, /className="product-brand-story-seal" aria-hidden="true">\{makerInitial\}/);
	assert.match(productStyles, /\.product-page \.product-brand-story\s*\{[^}]*grid-template-columns: 58px minmax\(0, 1fr\) auto;[^}]*border-left: 3px solid #b99245;[^}]*background:[^;]*linear-gradient/);
	assert.match(productStyles, /\.product-page \.product-brand-story h2\s*\{[^}]*color: #382920;/);
	assert.match(productStyles, /\.product-page \.product-brand-story-link\s*\{[^}]*background: #f7efdf;[^}]*color: #59402c;/);
});

test("materials and care are presented as readable, localized note cards", () => {
	assert.match(productPage, /className="product-materials-care-grid"/);
	assert.match(productPage, /translationKey="product\.details\.care_label"/);
	assert.match(productPage, /className="product-materials-care-mark" aria-hidden="true">✦/);
	assert.match(productPage, /className="product-materials-care-illustration" aria-hidden="true">[\s\S]*?care-routine\.gif/);
	assert.match(productStyles, /\.product-page \.product-materials-care-mark\s*\{[^}]*width: 40px;[^}]*height: 40px;[^}]*border-radius: 50%;/);
	assert.match(productStyles, /\.product-page \.product-materials-care-illustration\s*\{[^}]*width: 72px;[^}]*height: 64px;[^}]*position: absolute;[^}]*top: 14px;[^}]*right: 20px;/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-materials-care-illustration\s*\{[^}]*width: 46px;[^}]*height: 41px;/);
	assert.match(productStyles, /\.product-page \.product-materials-care-illustration img\s*\{[^}]*object-fit: contain;[^}]*object-position: center;/);
	assert.match(productStyles, /\.product-page \.product-materials-care-grid\s*\{[^}]*display: grid;[^}]*grid-template-columns: repeat\(auto-fit/);
	assert.match(productStyles, /\.product-page \.product-materials-care-note\s*\{[^}]*border-radius: 13px;[^}]*background: rgb\(255 253 250 \/ 94%\);/);
});

test("product detail layout is compact on phones and side-by-side in short landscape viewports", () => {
	const finalMobileProductStyles = productStyles.slice(productStyles.lastIndexOf("@media (max-width: 767px)"));
	assert.match(productStyles, /\.product-page \.product-first-screen-facts\s*\{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
	assert.match(finalMobileProductStyles, /\.product-page \.product-first-screen-facts\s*\{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);[^}]*grid-auto-flow: row;[^}]*overflow: visible;/);
	assert.match(productStyles, /\.product-page \.product-first-screen-facts\s*\{[^}]*gap: 0;[^}]*border: 1px solid rgb\(180 140 70 \/ 34%\);[^}]*border-radius: 13px;[^}]*radial-gradient\(ellipse at 50% 0[^}]*box-shadow: inset 0 1px 0/);
	assert.doesNotMatch(productStyles, /\.product-page \.product-first-screen-facts\s*\{[^}]*gold-vine-corner\.svg/);
	assert.match(productStyles, /\.product-page \.product-first-screen-reader\s*\{[^}]*width: 38px;[^}]*top: -30px;[^}]*left: 8px;/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-first-screen-reader\s*\{[^}]*width: 32px;[^}]*top: -24px;[^}]*left: 6px;/);
	assert.match(purchasePanel, /<source media="\(prefers-reduced-motion: reduce\)" srcSet="\/images\/ponyo-animation\/details\/reading-book-still\.png"/);
	assert.doesNotMatch(productStyles, /product-first-screen-reader\s*\{\s*display:\s*none/);
	assert.match(productStyles, /\.product-page \.product-first-screen-facts > div\s*\{[^}]*min-height: 64px;[^}]*align-items: center;[^}]*border-left: 1px solid rgb\(180 140 70 \/ 24%\);[^}]*text-align: center;/);
	assert.match(productStyles, /\.product-page \.product-first-screen-facts > div:first-child\s*\{[^}]*padding-left: 0;[^}]*border-left: 0;/);
	assert.match(productStyles, /\.product-page \.product-first-screen-facts dd\s*\{[^}]*font-size: clamp\(10px, 2\.8vw, 11\.5px\);[^}]*letter-spacing: normal;/);
	assert.match(productStyles, /\.product-page \.related-products\s*\{\s*margin-top: 56px;\s*padding-top: 28px;\s*border-top: 1px solid #e5dac8;/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-gallery-zoom \{[^}]*aspect-ratio: 1\.45 \/ 1/);
	assert.match(productStyles, /@media \(min-width: 600px\) and \(max-width: 1023px\) and \(max-height: 600px\) \{[\s\S]*?grid-template-columns: minmax\(0, \.82fr\) minmax\(0, 1\.18fr\)/);
	assert.match(productStyles, /object-fit: contain;[\s\S]*?transform: none;/);
	assert.match(purchasePanel, /Intl\.DateTimeFormat\(language, \{ month: "short", year: "numeric", timeZone: "UTC" \}\)/);
});
