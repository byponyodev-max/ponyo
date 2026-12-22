import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("../src/app/size-guide/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/maker-reservation.css", import.meta.url), "utf8");
const translations = readFileSync(new URL("../src/locales/static-ui-translations.ts", import.meta.url), "utf8");

test("homepage size showcase lives on the size guide and links to detailed comparisons", () => {
	const home = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
	assert.match(page, /<div className="store-home">\s*<section className="size-guide store-container" id="sizes">/s);
	assert.match(page, /href="#size-guide-scale-title"/);
	assert.doesNotMatch(home, /size-guide-tiles|size-guide-promo|domina-quote-marquee/);
});

test("size guide uses its supplied illustrations and keeps its lower-left gold accent", () => {
  assert.match(page, /Image src="\/images\/size\/hero\.png" alt="" fill/);
  assert.match(page, /image: "\/images\/size\/small\.png"/);
  assert.match(page, /image: "\/images\/size\/medium\.png"/);
  assert.match(page, /image: "\/images\/size\/large\.png"/);
  assert.match(page, /image: "\/images\/size\/giant\.png"/);
  assert.match(page, /id: "giant", size: "XL"/);
  assert.match(page, /Image className="size-guide-page-reference" src=\{tier\.image\} alt=""/);
  assert.doesNotMatch(page, /JellyfishArtwork id="size-guide-page-silver" tone="silver"/);
  assert.match(page, /JellyfishArtwork id="size-guide-page-gold" tone="gold"/);
  assert.match(page, /className="size-guide-page-card-index" aria-hidden="true"/);
  assert.doesNotMatch(page, /size-guide-page-bar/);
  assert.match(styles, /\.size-guide-page-reference \{[^}]*object-fit: contain/);
  assert.match(styles, /\.size-guide-page-card--large \{\s*--size-guide-reference-height: 204px;\s*\}[\s\S]*?\.size-guide-page-card--giant \{\s*--size-guide-reference-height: 230px;\s*\}/);
  assert.match(styles, /\.size-guide-page-card--large \{\s*--size-guide-reference-height: 184px;\s*\}[\s\S]*?\.size-guide-page-card--giant \{\s*--size-guide-reference-height: 210px;\s*\}/);
  assert.match(styles, /\.size-guide-page-reference \{[^}]*border: 1px solid #c6a24f;[^}]*border-radius: 12px;[^}]*box-shadow: 0 0 0 3px #fffdfa, 0 0 0 4px rgb\(198 162 79 \/ 24%\), 0 10px 24px rgb\(76 51 35 \/ 11%\);/);
  assert.match(styles, /\.size-guide-page-hero-product img \{[^}]*border: 1px solid #c6a24f;[^}]*border-radius: 50%;/);
  assert.match(styles, /@keyframes size-guide-page-float/);
  assert.match(styles, /@keyframes size-guide-page-sparkle/);
  assert.match(styles, /@keyframes size-guide-page-sheen/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.size-guide-page-jellyfish,[\s\S]*?animation: none;/);
});

test("size guide examples and guidance differ across size tiers", () => {
  assert.match(page, /const plushProducts = products\.filter\(\(product\) => product\.categorySlug === "plush" \|\| product\.categorySlug === "giant"\)/);
  assert.match(page, /const matches = plushProducts/);
  assert.match(page, /function largestSideCentimeters\(dimensions\?: string\)[\s\S]*?Math\.max\(\.\.\.values\.map/);
  assert.doesNotMatch(page, /function measuredCentimeters/);
  for (const locale of ["en", "ja", "ko"]) {
    const start = translations.indexOf(`\n\t${locale}: {`);
    const end = translations.indexOf("\n\t},", start);
    const localeTranslations = translations.slice(start, end);
    const guidance = [...localeTranslations.matchAll(/"size\.guide\.(?:small|medium|large|giant)\.feel": "([^"]+)"/g)].map((match) => match[1]);
    assert.equal(guidance.length, 4, `${locale} has guidance for every size tier`);
    assert.equal(new Set(guidance).size, 4, `${locale} guidance is unique per size tier`);
    assert.match(localeTranslations, /"size\.guide\.scale\.body": "[^"]*(?:longest listed side|最も長い辺|가장 긴 변)/i, `${locale} explains the measurement basis`);
  }
});
