import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/admin-reservation-report.ts", import.meta.url), "utf8");
const adminPage = readFileSync(new URL("../src/app/admin-portal/page.tsx", import.meta.url), "utf8");
const productPurchasePanel = readFileSync(new URL("../src/components/product/product-purchase-panel.tsx", import.meta.url), "utf8");
const productCommunity = readFileSync(new URL("../src/components/product/product-community.tsx", import.meta.url), "utf8");
const productDetailStyles = readFileSync(new URL("../src/app/maker-reservation.css", import.meta.url), "utf8");
const productDetailPage = readFileSync(new URL("../src/app/products/[id]/page.tsx", import.meta.url), "utf8");
const apiClient = readFileSync(new URL("../src/services/ponyo-api.client.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const context = { exports: {} };
vm.runInNewContext(outputText, context);

test("admin country totals combine products and sort by reservations", () => {
  const totals = context.exports.aggregateReservationsByCountry([
    { reservationsByCountry: [{ country: "JP", count: 4 }, { country: "KR", count: 2 }] },
    { reservationsByCountry: [{ country: "KR", count: 3 }, { country: "US", count: 1 }] },
    {},
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(totals)), [
    { country: "KR", count: 5 },
    { country: "JP", count: 4 },
    { country: "US", count: 1 },
  ]);
});

test("demand reports sort by count and filter by product or country", () => {
  const products = [
    { id: "a", name: "Alpha", sku: "A-1", reservationCount: 2, interestCount: 8, reservationsByCountry: [{ country: "JP", count: 2 }], interestsByCountry: [{ country: "JP", count: 8 }] },
    { id: "b", name: "Beta", sku: "B-1", reservationCount: 6, interestCount: 3, reservationsByCountry: [{ country: "KR", count: 6 }], interestsByCountry: [{ country: "KR", count: 3 }] },
    { id: "c", name: "Gamma", sku: "C-1", reservationCount: 1, interestCount: 1, reservationsByCountry: [], interestsByCountry: [] },
  ];
  assert.deepEqual(
    context.exports.filterAndSortDemandProducts(products, "reservations", "", "", "most").map((product) => product.id),
    ["b", "a", "c"],
  );
  assert.deepEqual(
    context.exports.filterAndSortDemandProducts(products, "interests", "a-", "JP", "least").map((product) => product.id),
    ["a"],
  );
});

test("admin shows reservation and interest country reports separately", () => {
  assert.ok(adminPage.includes('role="tablist"'));
  assert.ok(adminPage.includes('aria-controls="interest-report-panel"'));
  assert.ok(adminPage.includes('reservationTab === "reservations"'));
  assert.ok(adminPage.includes('reservationTab === "interests"'));
  assert.ok(adminPage.includes("Each row is one product; its country counts are shown beside that product."));
  assert.ok(adminPage.includes("Each row is one product; country counts stay with that product."));
  assert.ok(adminPage.includes("BY COUNTRY"));
  assert.ok(adminPage.includes("reservationProducts.map"));
  assert.ok(adminPage.includes('visibleRows(interestReportProducts, "interests").map((product) => <tr key={product.id}'));
  assert.ok(!adminPage.includes("Reservations by country across all products"));
  assert.ok(!adminPage.includes("Interests by country across all products"));
});

test("admin product rows expose each product's shipping confirmation state and rules", () => {
  const catalogEditor = readFileSync(new URL("../src/components/admin/catalog-editors.tsx", import.meta.url), "utf8");
  assert.ok(catalogEditor.includes("Shipping: {shippingStatus} · Manage"));
  assert.ok(catalogEditor.includes("Shipping destinations for this product"));
  assert.ok(catalogEditor.includes("I confirmed these destinations with the maker"));
  assert.ok(catalogEditor.includes("deliveryCountries.map((destination)"));
  assert.ok(catalogEditor.includes("Japan / South Korea"));
  assert.ok(catalogEditor.includes("Selected countries can reserve when reservations are open."));
  assert.ok(catalogEditor.includes("Unconfirmed means reservations are blocked for every country"));
});

test("one free reserve flow supports upcoming products and Ponyo countries", () => {
  assert.match(productPurchasePanel, /const reservePanelAvailable = shippingStatus !== "deliverable" \|\| waitlistEligible \|\| product\.reservationsOpen/);
  assert.match(productPurchasePanel, /const reserveTarget = "product-reserve"/);
  assert.match(productPurchasePanel, /disabled=\{readyForPreorder \? !storefrontFeatures\.commerce \|\| previewOnly : !reservePanelAvailable\}/);
  const productCardAction = readFileSync(new URL("../src/components/product/product-card-action.tsx", import.meta.url), "utf8");
  assert.match(productCardAction, /href=\{`\/products\/\$\{encodeURIComponent\(product\.id\)\}#product-reserve`\}/);
  assert.match(productDetailPage, /<ProductReservePanel/);
  assert.doesNotMatch(productDetailPage, /<ProductActionPanel/);
  assert.match(productCommunity, /import \{ deliveryCountries, getInterestCountryOptions, regionName \} from "@\/lib\/localization-options"/);
  const reservePanel = productCommunity.slice(productCommunity.indexOf("export function ProductReservePanel"), productCommunity.indexOf("function ProductPreorderReminder"));
  assert.match(reservePanel, /deliveryCountries\.map\(\(\{ code \}\) => \(\{ code, label: regionName\(code, language, code\) \}\)\)/);
  assert.doesNotMatch(reservePanel, /worldwideCountryCodes|getInterestCountryOptions/);
  assert.match(reservePanel, /const isReservation = Boolean\(reservationsOpen && shippingCountries\?\.includes\(validCountry\)\)/);
  assert.match(reservePanel, /options=\{countryOptions\.map/);
  assert.match(reservePanel, /searchable/);
  assert.match(reservePanel, /id=\{targetId\}/);
  assert.match(apiClient, /submitProductReservation:[\s\S]*\/products\/\$\{encodeURIComponent\(productId\)\}\/reservations/);
  assert.match(apiClient, /submitProductInterest:[\s\S]*\/products\/\$\{encodeURIComponent\(productId\)\}\/interests/);
  assert.match(reservePanel, /product\.reservation\.title", "Reserve a spot"/);
  assert.match(reservePanel, /product\.reserve\.description/);
  assert.match(reservePanel, /product\.reserve\.thank_you_title/);
  assert.doesNotMatch(reservePanel, /product\.interest\./);
});

test("product detail layout has refined desktop spacing and compact mobile panels", () => {
  assert.match(productDetailStyles, /\.product-page \.product-detail-layout \{[^}]*grid-template-columns: minmax\(0, 1\.08fr\) minmax\(390px, \.84fr\)/);
  assert.match(productDetailStyles, /\.product-page \.product-detail-copy \{[^}]*border-top: 3px solid #c6a24f/);
  assert.match(productDetailStyles, /@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-detail-copy \{[^}]*width: calc\(100% - 24px\)/);
  assert.match(productDetailStyles, /\.product-page \.product-materials-care \{[^}]*border-top: 1px solid #e4dac8/);
  assert.match(productDetailStyles, /\.product-page \.product-sticky-action-button \{[^}]*min-height: 52px/);
  assert.doesNotMatch(productDetailPage, /JellyfishArtwork|product-brand-story-art|product-brand-story-jellyfish/);
  assert.doesNotMatch(productDetailStyles, /product-jellyfish-float|product-sparkle-twinkle/);
  assert.match(productDetailStyles, /@keyframes product-exclusive-glow/);
  assert.match(productDetailStyles, /\.product-page \.product-brand-story \{[^}]*grid-template-columns: 54px minmax\(0, 1fr\) auto/);
  assert.match(productDetailStyles, /\.product-page \.product-brand-story \{[^}]*border-left: 3px solid #b99245/);
  assert.match(productDetailStyles, /\.product-page \.product-brand-story-actions \{[^}]*display: flex/);
  assert.match(productDetailStyles, /\.product-page \.product-brand-story-copy > p:not\(\.eyebrow\) \{[^}]*-webkit-line-clamp: 3/);
  assert.doesNotMatch(productDetailPage, /product-gallery-jellyfish/);
  assert.doesNotMatch(productDetailPage, /className="product-details-accordion"/);
});

test("the reserve form is a compact floating panel", () => {
  assert.match(productDetailStyles, /\.product-page \.product-reserve-panel,\s*\.product-page #product-reservation\.product-reserve-panel,\s*\.product-page #product-interest\.product-reserve-panel\s*\{[^}]*position: fixed/);
  assert.match(productDetailStyles, /\.product-page \.product-reserve-panel form \{[^}]*display: grid/);
  assert.match(productDetailStyles, /\.product-page \.product-reserve-panel \.product-review-submit \{[^}]*min-height: 50px/);
});

test("the compact reserve flow sends open supported reservations and otherwise records requests", () => {
  const reservePanel = productCommunity.slice(productCommunity.indexOf("export function ProductReservePanel"), productCommunity.indexOf("function ProductPreorderReminder"));
  assert.match(reservePanel, /const isReservation = Boolean\(reservationsOpen && shippingCountries\?\.includes\(validCountry\)\)/);
  assert.match(reservePanel, /submitProductReservation/);
  assert.match(reservePanel, /submitProductInterest/);
  assert.match(reservePanel, /This is not an order, and no payment is taken/);
  assert.match(reservePanel, /const \[submitted, setSubmitted\] = useState\(false\)/);
  assert.match(reservePanel, /setSubmitted\(true\)/);
  assert.match(reservePanel, /submitted\s*\? t\("product\.reserve\.thank_you_title", "Thank you!"\)/);
  assert.match(reservePanel, /submitted\s*\? <div className="product-reserve-success" role="status">[\s\S]*?product\.reserve\.thank_you_body[\s\S]*?<\/div>\s*: <>[\s\S]*?<form onSubmit=/);
  assert.doesNotMatch(reservePanel, /JellyfishArtwork|product-reserve-success-art/);
  assert.doesNotMatch(reservePanel, /product-form-success/);
  assert.doesNotMatch(reservePanel, /product-reservation-progress|reservationCount/);
  assert.match(apiClient, /getProductReservations: \(productId: string\) =>\s*apiRequest<\{ reservationCount: number; target: number \| null; open: boolean; deadline: string \| null; productionStatus: string \}>/);
  assert.match(apiClient, /submitProductReservation: \(productId: string, input: \{ email: string; country: string \}\) =>\s*apiRequest<\{ accepted: boolean; reservationCount: number; target: number \| null; open: boolean; productionStatus: string \}>/);
  const productTypes = readFileSync(new URL("../src/types/product.ts", import.meta.url), "utf8");
  assert.match(productTypes, /reservationTarget\?: number \| null/);
});
