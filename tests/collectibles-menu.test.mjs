import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const categories = read("../src/lib/product-categories.ts");
const animals = read("../src/lib/product-animals.ts");
const aliases = read("../src/app/collections/[slug]/page.tsx");
const navigation = read("../src/lib/store-navigation.ts");
const header = read("../src/components/layout/site-header.tsx");

test("the public category labels rename Giant and Home without changing stored slugs", () => {
	assert.match(categories, /\{ slug: "giant", name: "Ponyo XL" \}/);
	assert.match(categories, /\{ slug: "home", name: "Soft home" \}/);
	assert.match(categories, /"ponyo-xl": "giant"/);
	assert.match(aliases, /"ponyo-xl": "giant"/);
	assert.match(aliases, /"soft-home": "home"/);
});

test("Puppies is folded into Dogs in navigation filters while old puppy URLs remain compatible", () => {
	assert.doesNotMatch(animals, /slug:\s*"puppies"/);
	assert.match(animals, /slug:\s*"dogs"[\s\S]*?tags:\s*\[[^\]]*"puppy"/);
	assert.match(aliases, /"puppies"\]\)/);
	assert.match(aliases, /slug === "puppies" \? "dogs" : slug/);
});

test("the mobile Categories directory follows the shared top-level menu order and children", () => {
	assert.match(read("../src/app/collections/page.tsx"), /STORE_NAVIGATION\.map/);
	assert.match(read("../src/app/collections/page.tsx"), /item\.children\.map/);
	assert.match(header, /STORE_NAVIGATION\.map\(\(entry\)/);
	assert.match(header, /STORE_NAVIGATION\.map\(\(item\)/);
	assert.match(navigation, /title: "Food & objects"/);
	assert.match(navigation, /title: "Chairs & sofas"/);
	assert.match(navigation, /title: "Wall pieces"/);
	assert.match(navigation, /title: "Featured maker"/);
	assert.match(navigation, /title: "Maker services"/);
	assert.match(navigation, /title: "By price"/);
	assert.match(navigation, /title: "By occasion"/);
	assert.doesNotMatch(navigation, /Accessories|Personalise/);
});

test("store navigation filters map subcategories and occasions to the canonical collection", () => {
	assert.match(navigation, /href: "\/collections\/all\?group=animals"/);
	assert.match(navigation, /href: `\/collections\/all\?group=animals&animal=\$\{slug\}`/);
	assert.match(navigation, /href: "\/collections\/plush\?group=characters"/);
	assert.match(navigation, /href: "\/collections\/plush\?group=food-objects"/);
	assert.match(navigation, /href: "\/collections\/home\?group=cushions"/);
	assert.match(navigation, /href: "\/collections\/home\?group=chairs-sofas"/);
	assert.match(navigation, /href: "\/collections\/home\?group=wall-pieces"/);
	assert.match(navigation, /href: "\/collections\/all\?sort_by=price-ascending"/);
	assert.match(navigation, /href: "\/collections\/all\?gift=occasion"/);
	const shop = read("../src/app/shop/page.tsx");
	assert.match(shop, /function matchesNavigationGroup/);
	assert.match(shop, /const gift = first\(query\.gift\)/);
	assert.match(shop, /group === "animals"/);
	assert.match(shop, /group === "animals"\s*\?\s*t\("navigation\.store\.animals"\)/);
	assert.match(shop, /group === "animals"\s*\?\s*t\("home\.aisles\.animal_sub"\)/);
	assert.match(shop, /\.\.\.\(group \? \{ group \} : \{\}\)/);
	assert.match(shop, /filterUrl\(\["animal", "group", "gift"/);
	assert.match(shop, /group === "food-objects"/);
	assert.match(shop, /gift !== "occasion" \|\| isOccasionGift\(product\)/);
});
