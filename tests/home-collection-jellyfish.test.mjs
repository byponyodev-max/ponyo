import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("home hero and collection headers omit the animated page jellyfish", () => {
	const home = read("../src/app/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const siteFrame = read("../src/components/layout/site-frame.tsx");
	const styles = read("../src/app/theme-parity-polish.css");

	assert.match(home, /<SiteFrame className="store-home">/);
	assert.match(shop, /<SiteFrame className="store-page collection-page">/);
	assert.match(siteFrame, /!className\.includes\("store-home"\)/);
	assert.match(siteFrame, /!className\.includes\("collection-page"\)/);
	assert.doesNotMatch(home, /home-marketplace-jellyfish/);
	assert.doesNotMatch(styles, /home-marketplace-jellyfish|store-home>\.page-jellyfish-accent/);
});
