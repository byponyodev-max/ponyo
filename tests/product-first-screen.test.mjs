import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const productPage = read("src/app/products/[id]/page.tsx");
const purchasePanel = read("src/components/product/product-purchase-panel.tsx");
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
	assert.match(purchasePanel, /product\.dimensions/);
	assert.match(purchasePanel, /product\.weightGrams/);
	assert.match(purchasePanel, /product\.estimatedDeliveryDate/);
	assert.match(purchasePanel, /product\.editionCount/);
	assert.match(purchasePanel, /product\.materials &&/);
	assert.match(purchasePanel, /product\.action\.reserve_spot/);
	assert.match(purchasePanel, /Intl\.DateTimeFormat\(language, \{ month: "long", year: "numeric", timeZone: "UTC" \}\)/);

	for (const locale of ["en", "id", "ja", "ko", "zh-CN", "es"]) {
		for (const key of [
			"product.first_screen.maker",
			"product.first_screen.size_cm",
			"product.first_screen.weight",
			"product.first_screen.delivery_month",
			"product.first_screen.number_made",
			"product.first_screen.not_provided",
			"product.details.materials",
			"product.options.size_guide",
		]) {
			assert.ok(appTranslations[locale][key]?.trim(), `Missing ${locale}:${key}`);
		}
	}
});

test("size guide and maker attribution link to their destination pages", () => {
	assert.equal((purchasePanel.match(/className="product-size-guide-link"/g) ?? []).length, 2);
	assert.match(purchasePanel, /className="product-size-guide-link" href="\/size-guide"/);
	assert.match(purchasePanel, /product\.makerSlug \? <Link className="product-maker-link" href=\{`\/makers\/\$\{encodeURIComponent\(product\.makerSlug\)\}`\}/);
	assert.match(productStyles, /\.product-maker-attribution \.product-maker-link\s*\{[^}]*text-decoration: underline/);
	assert.match(productStyles, /\.product-option-group\.is-size-option \.product-size-guide-link\s*\{/);
});

test("color and size selectors appear immediately below the price", () => {
	const pricePosition = purchasePanel.indexOf('className="product-detail-price"');
	const optionsPosition = purchasePanel.indexOf('className="product-option-fields"');
	const makerPosition = purchasePanel.indexOf('className="product-maker-attribution"');
	assert.ok(pricePosition < optionsPosition && optionsPosition < makerPosition);
});

test("reservation section sits outside the product detail card", () => {
	const layoutEnd = productPage.indexOf("</section>", productPage.indexOf('className="product-detail-layout"'));
	const reservationPanel = productPage.indexOf("<ProductActionPanel");
	assert.ok(layoutEnd >= 0 && reservationPanel > layoutEnd);
	assert.doesNotMatch(productPage.slice(productPage.indexOf('className="product-detail-copy"'), layoutEnd), /ProductActionPanel/);
	assert.match(productStyles, /\.product-page \.product-reservation\s*\{[^}]*width: min\(1360px, calc\(100% - 72px\)\);[^}]*margin: 60px auto 40px;/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-reservation\s*\{[^}]*margin: 36px auto 30px;/);
});

test("brand spotlight transition uses a restrained gold divider", () => {
	assert.match(productStyles, /\.product-page \.product-brand-story::before\s*\{[^}]*width: 60px;[^}]*height: 1px;[^}]*background: linear-gradient\(90deg, transparent, #b99245 50%, transparent\);/);
	assert.doesNotMatch(productStyles, /\.product-page \.product-brand-story::after/);
});

test("product detail layout is compact on phones and side-by-side in short landscape viewports", () => {
	assert.match(productStyles, /\.product-page \.product-first-screen-facts\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
	assert.match(productStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-gallery-zoom \{[^}]*aspect-ratio: 1\.45 \/ 1/);
	assert.match(productStyles, /@media \(min-width: 600px\) and \(max-width: 1023px\) and \(max-height: 600px\) \{[\s\S]*?grid-template-columns: minmax\(0, \.82fr\) minmax\(0, 1\.18fr\)/);
	assert.match(productStyles, /object-fit: contain;[\s\S]*?transform: none;/);
});
