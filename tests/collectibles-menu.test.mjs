import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const header = readFileSync(
  new URL("../src/components/layout/site-header.tsx", import.meta.url),
  "utf8",
);
const categories = readFileSync(
  new URL("../src/lib/product-categories.ts", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/app/theme-parity-polish.css", import.meta.url),
  "utf8",
);

test("desktop menu puts discovery and the three collections before animal browsing and preferences", () => {
  const navigation = header.indexOf('<nav className="store-navigation"');
  const featuredAnimals = header.indexOf('<section className="desktop-menu-featured"');
  const preferences = header.indexOf('<MenuPreferences className="desktop-menu-preferences" />');

  assert.ok(navigation >= 0);
  assert.ok(featuredAnimals > navigation);
  assert.ok(preferences > featuredAnimals);
  assert.deepEqual(
    [...categories.matchAll(/\{ slug: "(plush|giant|home)", name: "(?:Plush|Giant|Home)" \}/g)].map(([, slug]) => slug),
    ["plush", "giant", "home"],
  );
  assert.match(header, /const productCategoryLinks = PRODUCT_CATEGORY_DEFINITIONS\s*\.map/);
  assert.match(header, /productCategoryLinks\.map\(\(item\)/);
  assert.doesNotMatch(header, /descriptionKey: `home\.header\.menu_|menu_[a-z_]+_description/);
  assert.doesNotMatch(header, /localization\.preferences_description/);
  assert.match(header, /key: "home\.header\.menu_shop_all_title"/);
});

test("mobile menu places category browsing and animal shortcuts before separate preferences", () => {
  const collections = header.indexOf('className="mobile-primary-links mobile-primary-links--collections"');
  const animals = header.indexOf('<section className="mobile-animal-section"');
  const preferences = header.indexOf('<MenuPreferences className="mobile-menu-preferences" />');

  assert.ok(collections >= 0);
  assert.ok(animals > collections);
  assert.ok(preferences > animals);
  assert.match(header, /<LocalizationPicker menuTab="destination" \/>/);
  assert.match(header, /<LocalizationPicker menuTab="language" \/>/);
  assert.match(header, /<LocalizationPicker menuTab="currency" \/>/);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.store-category-row > \.store-navigation\s*\{[^}]*display:\s*grid !important;/s);
  assert.match(styles, /\.mobile-menu-preferences \.menu-preferences-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/s);
  assert.match(styles, /\.menu-navigation-group > a:focus-visible/);
  assert.match(styles, /\.mobile-primary-links--collections\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.mobile-category-tiles a\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.mobile-menu-preferences \.localization-menu-setting\s*\{[^}]*min-height:\s*44px;[^}]*border:\s*0;[^}]*border-bottom:\s*1px solid #eee3da;[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.mobile-menu-label::after/);
});

test("animal shortcuts lead to filtered All results without legacy Domina or Oversized menu entries", () => {
  const animalLinks = [...header.matchAll(/href: "\/collections\/all\?animal=[a-z]+"/g)];
  assert.equal(animalLinks.length, 6);
  assert.match(header, /PRODUCT_CATEGORY_DEFINITIONS/);
  assert.match(header, /href="\/collections\/plush"/);
  assert.match(header, /href="\/collections\/giant"/);
  assert.match(header, /href="\/collections\/home"/);
  assert.doesNotMatch(header, /href="\/collections\/(?:plush-toys|oversized)"/);
  assert.doesNotMatch(header, /DesktopCollectiblesMenu|domina-promo|href: "\/collections\/oversized"/);
});
