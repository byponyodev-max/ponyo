import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const header = readFileSync(
  new URL("../src/components/layout/site-header.tsx", import.meta.url),
  "utf8",
);
const categories = readFileSync(
  new URL("../src/lib/product-categories.ts", import.meta.url),
  "utf8",
);
const animalFilters = readFileSync(
  new URL("../src/lib/product-animals.ts", import.meta.url),
  "utf8",
);
const collectionsPage = readFileSync(
  new URL("../src/app/collections/page.tsx", import.meta.url),
  "utf8",
);
const collectionTheme = readFileSync(
  new URL("../src/app/collection-theme.css", import.meta.url),
  "utf8",
);
const animalTabs = readFileSync(
  new URL("../src/components/home/animal-tabs.tsx", import.meta.url),
  "utf8",
);
const collectionAliases = readFileSync(
  new URL("../src/app/collections/[slug]/page.tsx", import.meta.url),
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

test("desktop menu puts discovery and the three collections before animal browsing and preferences", () => {
  const navigation = header.indexOf('<nav className="store-navigation"');
  const featuredAnimals = header.indexOf('<section className="desktop-menu-featured"');
  const preferences = header.indexOf('<MenuPreferences className="desktop-menu-preferences" />');

  assert.ok(navigation >= 0);
  assert.ok(featuredAnimals > navigation);
  assert.ok(preferences > featuredAnimals);
  const desktopNavigation = header.slice(navigation, featuredAnimals);
  assert.deepEqual(
    [...categories.matchAll(/\{ slug: "(plush|giant|home)", name: "(?:Plush|Giant|Home)" \}/g)].map(([, slug]) => slug),
    ["plush", "giant", "home"],
  );
  assert.match(header, /const productCategoryLinks = PRODUCT_CATEGORY_DEFINITIONS\s*\.map/);
  assert.match(header, /productCategoryLinks\.map\(\(item\)/);
  assert.match(header, /const collectionsIndexLink = \{\s*title: "Categories",\s*key: "tabbar\.categories",\s*href: "\/collections"/);
  assert.match(desktopNavigation, /<MenuNavLink item=\{collectionsIndexLink\} current=\{pathname === collectionsIndexLink\.href\}/);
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
  assert.match(styles, /\.store-header \.store-category-row\s*\{\s*width: min\(1680px, calc\(100% - 64px\)\);[^}]*padding-bottom:\s*0;/s);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.desktop-menu-featured > div\s*\{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/s);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.desktop-menu-featured > div > a\s*\{[^}]*min-height:\s*52px;[^}]*flex-direction:\s*row;/s);
  assert.match(
    styles.slice(styles.lastIndexOf("@media (min-width: 768px) and (max-width: 1099px)")),
    /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/,
  );
  assert.match(styles, /\.store-header \.store-category-row\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.store-navigation\s*\{[^}]*order:\s*0;/s);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.desktop-menu-featured\s*\{[^}]*order:\s*1;/s);
  assert.match(styles, /\.desktop-menu-footer \.desktop-menu-preferences \.localization-menu-setting\s*\{[^}]*height:\s*58px;[^}]*min-height:\s*58px;/s);
  assert.match(styles, /\.desktop-menu-footer \.desktop-menu-preferences \.localization-menu-setting-copy > span\s*\{[^}]*white-space:\s*nowrap;/s);
  assert.match(styles, /\.mobile-menu-preferences \.menu-preferences-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/s);
  assert.match(styles, /\.menu-navigation-group > a:focus-visible/);
  assert.match(styles, /\.mobile-primary-links--collections\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.mobile-category-tiles a\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(baseStyles, /\.mobile-category-tiles\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/s);
  assert.match(styles, /\.mobile-category-tiles a:nth-child\(4n \+ 2\),[\s\S]*?\.mobile-category-tiles a:nth-child\(4n \+ 4\)/);
  assert.match(styles, /\.mobile-category-tiles a:nth-child\(n \+ 5\)/);
  assert.match(styles, /\.mobile-menu-preferences \.localization-menu-setting\s*\{[^}]*min-height:\s*44px;[^}]*border:\s*0;[^}]*border-bottom:\s*1px solid #eee3da;[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.mobile-menu-label::after/);
});

test("animal shortcuts lead to filtered All results without legacy Domina or Oversized menu entries", () => {
  const slugs = [...animalFilters.matchAll(/slug: "(bears|bunnies|cats|dogs|foxes|pandas|penguins|puppies)"/g)].map(([, slug]) => slug);
  const images = [...animalFilters.matchAll(/image: "(\/images\/mascots\/animal\/[^"]+)"/g)].map(([, image]) => image);
  assert.deepEqual(slugs, ["bears", "bunnies", "cats", "dogs", "foxes", "pandas", "penguins", "puppies"]);
  assert.equal(images.length, 8);
  for (const image of images) assert.ok(existsSync(new URL(`../public${image}`, import.meta.url)), `${image} is missing`);
  assert.match(animalFilters, /name: "Puppies"[^]*tags: \["puppy"\]/);
  assert.match(animalFilters, /name: "Dogs"[^]*tags: \["dog", "corgi", "puppy"\]/);
  assert.match(animalFilters, /name: "Foxes"[^]*tags: \["fox"\]/);
  const collectionImages = [...collectionsPage.matchAll(/"(\/images\/categories\/collections\/[^"]+)"/g)].map(([, image]) => image);
  assert.deepEqual(collectionImages, [
    "/images/categories/collections/plush.png",
    "/images/categories/collections/giant.png",
    "/images/categories/collections/home.png",
    "/images/categories/collections/new-arrival.png",
  ]);
  for (const image of collectionImages) assert.ok(existsSync(new URL(`../public${image}`, import.meta.url)), `${image} is missing`);
  assert.match(collectionsPage, /plush: "\/images\/categories\/collections\/plush\.png"/);
  assert.match(collectionsPage, /giant: "\/images\/categories\/collections\/giant\.png"/);
  assert.match(collectionsPage, /home: "\/images\/categories\/collections\/home\.png"/);
  assert.match(collectionsPage, /image: "\/images\/categories\/collections\/new-arrival\.png"/);
  const heroMarkup = collectionsPage.match(/<header className="collections-landing-hero">([\s\S]*?)<\/header>/)?.[1];
  assert.ok(heroMarkup);
  assert.doesNotMatch(heroMarkup, /<Image|collections-landing-hero-(?:art|bubble)/);
  assert.match(collectionsPage, /<div className="collections-landing-divider" aria-hidden="true"><span>✦<\/span><\/div>/);
  const featuredCards = collectionsPage.slice(
    collectionsPage.indexOf("const featuredCards = ["),
    collectionsPage.indexOf("\n\treturn ("),
  );
  assert.ok(featuredCards.length > 0);
  assert.doesNotMatch(featuredCards, /count:/);
  assert.match(collectionsPage, /<b><span>\{t\("static\.collections\.explore"\)\}<\/span><i aria-hidden="true">→<\/i><\/b>/);
  assert.doesNotMatch(collectionsPage, /static\.collections\.count\.(?:one|other)|matching\.length/);
  assert.match(collectionTheme, /\.collections-featured-grid\s*\{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/s);
  assert.match(collectionTheme, /@media \(min-width: 768px\) and \(max-width: 1023px\)\s*\{[\s\S]*?\.collections-featured-grid\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(collectionTheme, /\.collections-landing-hero\s*\{[^}]*width:\s*100vw;[^}]*margin-left:\s*calc\(50% - 50vw\);[^}]*border-radius:\s*0;/s);
  assert.match(collectionTheme, /\.collections-landing-divider::before\s*\{[^}]*linear-gradient\(90deg, transparent 0, #c49a58 16%, #c49a58 84%, transparent 100%\)/s);
  assert.match(collectionTheme, /\.collections-landing-divider span\s*\{[^}]*border-radius:\s*50%;[^}]*box-shadow:/s);
  assert.match(collectionTheme, /@media \(max-width: 767px\)\s*\{[\s\S]*?\.collections-landing-hero\s*\{[^}]*border-radius:\s*0;/);
  assert.match(collectionTheme, /\.collections-landing\s*\{[^}]*margin:\s*0 auto 88px;/s);
  assert.match(collectionTheme, /@media \(max-width: 767px\)\s*\{[\s\S]*?\.collections-landing\s*\{[^}]*margin:\s*0 auto 52px;/);
  assert.match(collectionTheme, /@media \(min-width: 768px\) and \(max-width: 1023px\)\s*\{[\s\S]*?\.collections-landing\s*\{[^}]*margin-block:\s*0 56px;/);
  assert.match(collectionTheme, /@media \(min-width: 1200px\)\s*\{[\s\S]*?\.collections-landing\s*\{[^}]*margin-top:\s*0;/);
  assert.doesNotMatch(collectionTheme, /\.collections-landing-hero-(?:art|bubble)|\.collections-landing-stamp/);
  assert.match(header, /const animalCategories = animalFilters\.flatMap/);
  assert.match(collectionsPage, /animalFilters\.flatMap/);
  assert.match(collectionsPage, /Image src=\{collection\.image\}/);
  assert.match(animalTabs, /Image src=\{tab\.image\}/);
  assert.match(collectionAliases, /new Set\(\["bears", "bunnies", "cats", "dogs", "foxes", "pandas", "penguins", "puppies"\]\)/);
  assert.match(styles, /\.store-header \.store-category-slot\.is-open \.desktop-menu-featured > div\s*\{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/s);
  assert.match(header, /PRODUCT_CATEGORY_DEFINITIONS/);
  assert.match(header, /href="\/collections\/plush"/);
  assert.match(header, /href="\/collections\/giant"/);
  assert.match(header, /href="\/collections\/home"/);
  assert.doesNotMatch(header, /href="\/collections\/(?:plush-toys|oversized)"/);
  assert.doesNotMatch(header, /DesktopCollectiblesMenu|domina-promo|href: "\/collections\/oversized"/);
});
