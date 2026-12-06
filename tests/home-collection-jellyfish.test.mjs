import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the site frame and collection header omit the animated page jellyfish", () => {
	const home = read("../src/app/page.tsx");
	const shop = read("../src/app/shop/page.tsx");
	const siteFrame = read("../src/components/layout/site-frame.tsx");
	const styles = read("../src/app/theme-parity-polish.css");
	const forMakers = read("../src/app/for-makers/page.tsx");
	const makerProfile = read("../src/app/makers/[slug]/page.tsx");
	const sizeGuide = read("../src/app/size-guide/page.tsx");
	const faq = read("../src/app/pages/[slug]/page.tsx");
	const heroStyles = read("../src/app/maker-reservation.css");
	const faqStyles = read("../src/app/collection-theme.css");

	assert.match(home, /<SiteFrame className="store-home">/);
	assert.match(shop, /<SiteFrame className="store-page collection-page">/);
	assert.doesNotMatch(siteFrame, /page-jellyfish-accent|showPageJellyfish/);
	assert.doesNotMatch(home, /home-marketplace-jellyfish/);
	assert.doesNotMatch(shop, /collection-heading-ornament|collection-heading-gold-jellyfish/);
	assert.doesNotMatch(styles, /home-marketplace-jellyfish|page-jellyfish-accent|page-jellyfish-float/);
	assert.doesNotMatch(forMakers, /maker-hero-jellyfish/);
	assert.doesNotMatch(makerProfile, /maker-profile-jellyfish--silver/);
	assert.doesNotMatch(sizeGuide, /size-guide-page-jellyfish--silver/);
	assert.doesNotMatch(faq, /faq-jellyfish--gold"/);
	assert.doesNotMatch(heroStyles, /maker-hero-jellyfish|maker-mascot-peek|maker-profile-jellyfish--silver|size-guide-page-jellyfish--silver/);
	assert.doesNotMatch(faqStyles, /\.faq-page \.faq-jellyfish--gold\s*\{/);
});
