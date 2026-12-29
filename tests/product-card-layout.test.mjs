import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

function load(path, mocks = {}) {
	const source = ts.transpileModule(read(path), {
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022,
			jsx: ts.JsxEmit.ReactJSX,
		},
	}).outputText;
	const context = {
		exports: {},
		require: (id) => (id in mocks ? mocks[id] : require(id)),
	};
	vm.runInNewContext(source, context);
	return context.exports;
}

const { selectRelatedProducts } = load("../src/lib/related-products.ts");
const product = { id: "current", categoryName: "Bears", tags: ["premium"] };
const item = (id, categoryName = "Cats", tags = []) => ({
	id,
	categoryName,
	tags,
});

test("recommendations contain only distinct products from the same category", () => {
	const products = [
		product,
		item("other-1"),
		item("bear", "Bears"),
		item("premium", "Cats", ["premium"]),
		item("other-2"),
		item("other-3"),
		item("other-4"),
		item("other-5"),
		item("bear", "Bears"),
	];
	assert.deepEqual(
		Array.from(selectRelatedProducts(products, product), ({ id }) => id),
		["bear"],
	);
	assert.equal(selectRelatedProducts([product], product).length, 0);
	assert.equal(
		selectRelatedProducts([product, item("same-category", "Bears"), item("other")], product).length,
		1,
	);
	assert.equal(selectRelatedProducts(products.slice(1), product).length, 1);
});

test("the detail page passes six-item selection to its recommendations grid using the full catalog request", () => {
	const page = read("../src/app/products/[id]/page.tsx");
	const homepageShelf = read("../src/components/product/product-shelf.tsx");
	const cardStyles = read("../src/app/home-editorial.css");
	assert.match(page, /getLocalizedProducts\("\?limit=100"\)/);
	assert.match(
		page,
		/const related = selectRelatedProducts\(products, product\)/,
	);
	assert.match(
		page,
		/className="related-products store-container"[\s\S]*<ProductGrid products=\{related\}/,
	);
	assert.match(homepageShelf, /<ProductGrid products=\{products\} rail=\{rail\} compact=\{compact\} \/>/);
	assert.match(cardStyles, /\.store-main \.shop-product-card\s*\{\s*border: 0;\s*background: transparent;/);
	assert.match(cardStyles, /\.store-main \.shop-product-image\.is-transparent-cutout\s*\{\s*background: transparent;/);
	assert.doesNotMatch(cardStyles, /\.store-main:not\(\.product-page\) \.shop-product-card/);
});

test("product cards use a warm diffuse glow on hover and keyboard focus", () => {
	const styles = read("../src/app/home-editorial.css");
	assert.match(styles, /@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\)/);
	assert.match(styles, /\.store-main \.shop-product-card:hover::before,\s*\.store-main \.shop-product-card:focus-within::before/);
	assert.match(styles, /background: radial-gradient\(ellipse,/);
	assert.match(styles, /\.shop-product-image\.is-transparent-cutout img[\s\S]*?filter: drop-shadow\(0 0 9px rgb\(222 170 82 \/ 70%\)\)/);
});

test("collection promo tiles stay transparent and distinguish themselves with warm text colors", () => {
	const styles = read("../src/app/theme-parity-polish.css");
	assert.match(styles, /\.collection-page \.catalog-promo-tile\s*\{[^}]*background:\s*transparent;/s);
	for (const promo of ["drops", "all", "giant", "request"]) {
		const rule = styles.match(new RegExp(`\\.collection-page \\.catalog-promo-${promo}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
		assert.match(rule, /color:\s*#[\da-f]{6};/i, `${promo} promo should have its own text color`);
		assert.doesNotMatch(rule, /background:/, `${promo} promo should not have a colored card background`);
	}
});

test("the detail page removes the proof section but keeps maker links and verified exclusivity", () => {
	const page = read("../src/app/products/[id]/page.tsx");
	const makerPage = read("../src/app/makers/[slug]/page.tsx");
	assert.doesNotMatch(page, /product-proof-in-gallery|const proofFacts = \[/);
	assert.match(page, /\{product\.onlyAtPonyo && <span className="product-gallery-approval-badge">/);
	assert.match(page, /className="product-gallery-approval-star" aria-hidden="true">★/);
	assert.match(
		page,
		/\{product\.makerSlug && <Link className="product-brand-story"/,
	);
	assert.match(makerPage, /getLocalizedProducts\("\?limit=100", locale\)/);
	assert.match(makerPage, /product\.makerSlug === slug/);
});

load("../src/components/product/product-card.tsx", {
	"next/image": { default: "img" },
	"next/link": { default: "a" },
	"@/lib/wishlist": {
		useWishlistHandles: () => [],
		saveWishlist() {},
	},
	"@/lib/storefront-features": {
		storefrontFeatures: { productReservations: false, commerce: false },
	},
	"@/lib/localization-options": {
		regionName: (code) => code,
	},
	"@/lib/product-detail-images": {
		transparentDemoCatalogImage: (image) => image,
	},
	"@/lib/product-shipping": {
		getProductShippingStatus: (item, country) => {
			if (item.shippingCountries == null) return "unconfirmed";
			return item.shippingCountries.includes(country) ? "deliverable" : "unavailable";
		},
		isProductUnavailableForCountry: (item, country) =>
			(item.shippingCountries != null &&
				!item.shippingCountries.includes(country)) ||
			item.availability === "unavailable" ||
			["Coming Soon", "Waitlist", "Unavailable"].includes(item.availabilityStatus ?? "") ||
			Boolean(item.variants?.length && item.variants.every((variant) => variant.availability === "unavailable")),
	},
	"@/components/layout/localization-provider": {
		useLocalization: () => ({
			country: "JP",
			language: "en",
			formatPrice: (amount) => `IDR\u00a0${amount.toLocaleString("de-DE")}`,
			t: (_, fallback) => fallback,
		}),
	},
});

const {
	filterProductsByCountryAvailability,
	getProductShippingStatus,
	isProductAvailableForCountry,
	isProductUnavailableForCountry,
	sortProductsByDelivery,
} = load("../src/lib/product-shipping.ts", {
	"@/lib/storefront-features": {
		storefrontFeatures: { productReservations: true },
	},
});

test("delivery sorting keeps the full catalog and prioritizes deliverable products stably", () => {
	const products = [
		{ id: "unknown", shippingCountries: null },
		{ id: "not-jp", shippingCountries: ["KR"] },
		{ id: "jp", shippingCountries: ["JP"] },
	];
	const sorted = sortProductsByDelivery(products, "JP");
	assert.deepEqual(Array.from(sorted, ({ id }) => id), ["jp", "unknown", "not-jp"]);
	assert.equal(sorted.length, products.length);
	assert.equal(getProductShippingStatus(products[0], "JP"), "unconfirmed");
	assert.equal(getProductShippingStatus(products[1], "JP"), "unavailable");
});

test("unavailable products include stock-outs and destination mismatches, not unconfirmed shipping", () => {
	const base = { availability: "available", shippingCountries: ["JP"] };
	assert.equal(isProductUnavailableForCountry(base, "JP"), false);
	assert.equal(isProductUnavailableForCountry({ ...base, availability: "unavailable" }, "JP"), true);
	assert.equal(isProductUnavailableForCountry({ ...base, shippingCountries: null }, "JP"), false);
	assert.equal(isProductUnavailableForCountry({ ...base, shippingCountries: ["KR"] }, "JP"), true);
	assert.equal(isProductUnavailableForCountry({
		...base,
		variants: [{ availability: "unavailable" }],
	}, "JP"), true);
	assert.equal(isProductUnavailableForCountry({
		...base,
		availability: "needs_confirmation",
	}, "JP"), false);
});

test("country availability separates confirmed deliverable products from unavailable and unconfirmed products", () => {
	const products = [
		{ id: "jp", availability: "available", shippingCountries: ["JP"] },
		{ id: "kr", availability: "available", shippingCountries: ["KR"] },
		{ id: "unknown", availability: "available", shippingCountries: null },
		{ id: "sold-out", availability: "unavailable", shippingCountries: ["JP"] },
	];
	assert.deepEqual(
		Array.from(filterProductsByCountryAvailability(products, "JP", "available"), ({ id }) => id),
		["jp"],
	);
	assert.deepEqual(
		Array.from(filterProductsByCountryAvailability(products, "JP", "unavailable"), ({ id }) => id),
		["kr", "sold-out"],
	);
});

test("open reservations are destination-available without enabling checkout inventory", () => {
	const products = [
		{ id: "jp-open", availability: "unavailable", availabilityStatus: "Coming Soon", reservationsOpen: true, shippingCountries: ["JP"] },
		{ id: "kr-open", availability: "unavailable", availabilityStatus: "Coming Soon", reservationsOpen: true, shippingCountries: ["KR"] },
		{ id: "jp-closed", availability: "unavailable", reservationsOpen: false, shippingCountries: ["JP"] },
		{ id: "unknown", availability: "unavailable", reservationsOpen: true, shippingCountries: null },
	];
	assert.equal(isProductAvailableForCountry(products[0], "JP"), true);
	assert.deepEqual(
		Array.from(filterProductsByCountryAvailability(products, "JP", "available"), ({ id }) => id),
		["jp-open"],
	);
	assert.deepEqual(
		Array.from(filterProductsByCountryAvailability(products, "JP", "unavailable"), ({ id }) => id),
		["kr-open", "jp-closed", "unknown"],
	);
});

test("homepage product sections only use products deliverable to the selected destination", () => {
	const homePage = read("../src/app/page.tsx");
	assert.match(homePage, /resolveRegionCountry\(/);
	assert.match(homePage, /filterProductsByCountryAvailability\(catalogProducts, country, "available"\)/);
	assert.match(homePage, /selectDistinctHomepageShelves\(products\)/);
	assert.doesNotMatch(homePage, /const categoryProducts = products\.filter/);
});

test("category grids do not label products with availability status", () => {
	const jsx = (type, props) => ({ type, props });
	const { ProductGrid } = load("../src/components/product/product-grid.tsx", {
		"react/jsx-runtime": { jsx, jsxs: jsx },
		"next/link": { default: "Link" },
		"@/components/product/product-card": { ProductCard: "ProductCard" },
		"@/components/layout/localization-provider": {
			useLocalization: () => ({ country: "JP", t: (_, fallback) => fallback }),
		},
		"@/lib/product-shipping": {
			sortProductsByDelivery,
		},
	});
	const tree = ProductGrid({
		preserveOrder: true,
		products: [
			{ id: "unconfirmed", availability: "available", shippingCountries: null },
			{ id: "not-jp", availability: "available", shippingCountries: ["KR"] },
			{ id: "sold-out", availability: "unavailable", shippingCountries: ["JP"] },
			{ id: "available", availability: "available", shippingCountries: ["JP"] },
		],
	});
	const unavailableSection = (() => {
		const visit = (node) => {
			if (Array.isArray(node)) return node.map(visit).find(Boolean);
			if (!node || typeof node !== "object") return undefined;
			if (node.type === "section") return node;
			return visit(node.props?.children);
		};
		return visit(tree);
	})();
	const cardIds = [];
	const collectCards = (node) => {
		if (Array.isArray(node)) return node.forEach(collectCards);
		if (!node || typeof node !== "object") return;
		if (node.type === "ProductCard") cardIds.push(node.props.product.id);
		collectCards(node.props?.children);
	};
	collectCards(tree);

	assert.equal(unavailableSection, undefined);
	assert.deepEqual(cardIds, ["unconfirmed", "not-jp", "sold-out", "available"]);
});

test("product cards show the current price without sale-price claims", () => {
	const cardSource = read("../src/components/product/product-card.tsx");
	assert.match(cardSource, /className="shop-product-current-price"/);
	assert.doesNotMatch(cardSource, /<del>|discountPercent|compareAtAmount/);
	assert.match(cardSource, /product\.makerName\?\.trim\(\) \|\| product\.supplierName/);
});

test("product cards clamp long names to one line without losing the full accessible name", () => {
	const css = read("../src/app/product-card-actions.css");
	const cardSource = read("../src/components/product/product-card.tsx");
	const shopPage = read("../src/app/shop/page.tsx");
	assert.match(
		css,
		/\.shop-product-title\s*\{[^}]*height: 1\.3em;[^}]*overflow: hidden;[^}]*display: block;[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/,
	);
	assert.match(
		css,
		/\.shop-product-meta>span\s*\{[^}]*overflow: hidden;[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/,
	);
	assert.match(css, /\.shop-product-info\s*\{[^}]*display: grid;[^}]*grid-template-rows: 1\.3em 1\.3em auto;[^}]*gap: 2px;[^}]*padding: 6px 7px 7px;/);
	assert.match(css, /\.store-main \.product-grid\s*\{[^}]*grid-auto-rows: 1fr;[^}]*gap: 8px;/);
	assert.match(css, /@media \(max-width: 767px\)[\s\S]*?\.store-main \.product-grid\s*\{[^}]*gap: 6px;/);
	assert.match(cardSource, /className="shop-product-title" title=\{productName\}/);
	assert.match(cardSource, /productLinkLabel = `\$\{t\("product\.action\.view", `View \$\{productName\}`/);
	assert.match(cardSource, /aria-label=\{productLinkLabel\} title=\{`\$\{productName\} - \$\{makerName\} - \$\{productPrice\}`\}/);
	assert.match(cardSource, /<span title=\{makerName\}>\{makerName\}<\/span>/);
	assert.match(shopPage, /<ProductGrid products=\{sorted\} fillSlots fillColumns=\{\[2, 3, 6, 6\]\} \/>/);
});

test("product cards and detail pages do not show redundant Premium or Rare labels", () => {
	const cardSource = read("../src/components/product/product-card.tsx");
	const productGrid = read("../src/components/product/product-grid.tsx");
	const productShelf = read("../src/components/product/product-shelf.tsx");
	const shopPage = read("../src/app/shop/page.tsx");
	const animalTabs = read("../src/components/home/animal-tabs.tsx");
	const purchasePanel = read("../src/components/product/product-purchase-panel.tsx");
	assert.doesNotMatch(cardSource, /product\.label\.(?:premium|rare)|tags\.includes\("(?:premium|rare)"\)/);
	assert.doesNotMatch(productGrid, /\bbadges\b|badge=\{/);
	assert.doesNotMatch(productShelf, /\bbadges\b/);
	assert.doesNotMatch(shopPage, /shop\.badge\.(?:premium|rare)|const badges/);
	assert.doesNotMatch(animalTabs, /badges=|["']Rare["']/);
	assert.doesNotMatch(purchasePanel, /product-rarity|product\.label\.rare/);
	assert.doesNotMatch(cardSource, /product\.label\.(?:new|xl)|product-labels|statusLabel/);
});

test("product shelves keep unmapped copy without queuing an empty translation key", () => {
	const calls = [];
	const { ProductShelf } = load("../src/components/product/product-shelf.tsx", {
		"react/jsx-runtime": {
			jsx: (type, props) => ({ type, props }),
			jsxs: (type, props) => ({ type, props }),
		},
		"next/link": { default: "a" },
		"@/components/product/product-grid": { ProductGrid: "ProductGrid" },
		"@/components/layout/localization-provider": {
			useLocalization: () => ({
				t: (key, fallback) => {
					calls.push({ key, fallback });
					return fallback;
				},
			}),
		},
	});
	const textContent = (node) => {
		if (typeof node === "string") return node;
		if (Array.isArray(node)) return node.map(textContent).join("");
		return node && typeof node === "object"
			? textContent(node.props?.children)
			: "";
	};

	const eyebrow = "An unmapped eyebrow";
	const description = "An unmapped description";
	const tree = ProductShelf({
		id: "unmapped",
		eyebrow,
		title: "Unmapped title",
		description,
		products: [],
	});

	assert.deepEqual(calls, [{ key: "home.see_all", fallback: "Shop all →" }]);
	assert.ok(textContent(tree).includes(eyebrow));
	assert.ok(textContent(tree).includes(description));

	calls.length = 0;
	ProductShelf({
		id: "new-arrivals",
		eyebrow: "FRESH FINDS, CHOSEN WITH CARE",
		title: "New Discoveries",
		description: "The newest plush on Ponyo.",
		products: [],
		linkLabel: "See all →",
	});
	assert.deepEqual(calls.map(({ key }) => key), [
		"home.v2.new_title",
		"home.v2.new_sub",
		"home.shelf.new_eyebrow",
		"home.v2.see_all",
	]);

	calls.length = 0;
	ProductShelf({
		id: "best-sellers",
		eyebrow: "PONYO FAVORITES",
		title: "Best Sellers",
		description: "Curated preview picks.",
		products: [],
		linkLabel: "See all →",
	});
	assert.deepEqual(calls.map(({ key }) => key), [
		"home.best_sellers.title",
		"home.best_sellers.sub",
		"home.best_sellers.eyebrow",
		"home.v2.see_all",
	]);
});

test("product cards omit reserve actions while retaining full-card product navigation", () => {
	const cardSource = read("../src/components/product/product-card.tsx");
	assert.doesNotMatch(cardSource, /ProductCardAction|product-card-action/);
	assert.doesNotMatch(
		cardSource,
		/shop-product-shipping-status|product\.status\.|product\.label\.|product-labels|shop-product-dispatch|product-card-arrow/,
	);
	assert.doesNotMatch(cardSource, /add_to_cart|Notify me|<del>/);
	assert.match(cardSource, /className="shop-product-title"/);
	assert.match(cardSource, /product\.makerName\?\.trim\(\) \|\| product\.supplierName/);
	assert.match(cardSource, /className="shop-product-current-price"/);
	assert.match(cardSource, /href=\{`\/products\/\$\{product\.id\}#product-gallery-top`\}/);
});

test("wishlist hearts work on cards and product details without changing the purchase panel", () => {
	const cardSource = read("../src/components/product/product-card.tsx");
	const cardActionsCss = read("../src/app/product-card-actions.css");
	const purchasePanel = read("../src/components/product/product-purchase-panel.tsx");
	const gallery = read("../src/components/product/product-gallery.tsx");
	const page = read("../src/app/products/[id]/page.tsx");
	assert.match(cardSource, /useWishlistHandles/);
	assert.match(cardSource, /saveWishlist/);
	assert.match(cardSource, /className=\{`wishlist-toggle\$\{isSaved \? " is-saved" : ""\}`\}/);
	const cardPriceRow = cardSource.match(/<div className="shop-product-bottom">([\s\S]*?)<\/div>/)?.[1] ?? "";
	assert.match(cardPriceRow, /className=\{`wishlist-toggle/);
	assert.match(cardSource, /aria-pressed=\{isSaved\}/);
	assert.match(cardSource, /onClick=\{toggleWishlist\}/);
	assert.match(cardActionsCss, /\.shop-product-card \.shop-product-bottom \.wishlist-toggle\s*\{[^}]*width:\s*32px;[^}]*height:\s*32px;[^}]*position:\s*relative;[^}]*inset:\s*auto;[^}]*margin-left:\s*auto;/s);
	assert.match(cardActionsCss, /@media \(max-width: 767px\)[\s\S]*?\.shop-product-card \.shop-product-bottom \.wishlist-toggle\s*\{[^}]*width:\s*30px;[^}]*height:\s*30px;[^}]*margin-left:\s*auto;/);
	assert.doesNotMatch(purchasePanel, /useWishlistHandles|product-save/);
	assert.match(gallery, /className=\{`product-gallery-wishlist\$\{saved \? " is-saved" : ""\}`\}/);
	assert.match(gallery, /aria-label=\{saved \? t\("product\.action\.remove_saved", "Remove from wishlist"\) : t\("product\.action\.save", "Save to wishlist"\)\}/);
	assert.match(gallery, /onClick=\{toggleWishlist\}/);
	assert.match(page, /<ProductGallery title=\{product\.name\} images=\{productImages\} productSlug=\{product\.slug\} \/>/);
});

test("reservable variant options stay selectable while reservations are open", () => {
	const purchasePanel = read("../src/components/product/product-purchase-panel.tsx");
	const availabilityLogic = purchasePanel.match(/const unavailable = ([\s\S]*?);\n\s*const colorStyle/)?.[1];
	assert.ok(availabilityLogic, "variant availability logic is present");
	assert.match(availabilityLogic, /variant\.availability !== "unavailable"/);
	assert.match(availabilityLogic, /storefrontFeatures\.productReservations && product\.reservationsOpen/);
});

test("product card navigation targets the exclusive badge at the top of the gallery", () => {
	const page = read("../src/app/products/[id]/page.tsx");
	const css = read("../src/app/maker-reservation.css");
	assert.match(page, /className="product-gallery-hero" id="product-gallery-top"/);
	assert.match(css, /\.product-gallery-hero\s*\{[^}]*scroll-margin-top: 124px;/);
	assert.match(
		css,
		/@media \(max-width: 767px\) \{[\s\S]*?\.product-page \.product-gallery-hero\s*\{[^}]*scroll-margin-top: 88px;/,
	);
});

test("product waitlist shows the lantern-lit waiting-list character panorama", () => {
	const community = read("../src/components/product/product-community.tsx");
	const css = read("../src/app/theme-parity-polish.css");
	assert.match(
		community,
		/className="product-waitlist-lineup" aria-hidden="true"/,
	);
	assert.match(
		community,
		/className="product-waitlist-layout">\s*<section className="product-waitlist"[\s\S]*?<\/section>\s*<div className="product-waitlist-side-art"[\s\S]*className="product-waitlist-side-copy"[\s\S]*A little magic/,
	);
	assert.match(
		community,
		/className="product-waitlist-side-constellation" viewBox="0 0 600 180"[\s\S]*product-waitlist-starfall/,
	);
	assert.doesNotMatch(community, /product-waitlist-side-arrow/);
	assert.match(
		community,
		/src="\/images\/ponyo-plushies\.png" alt="" fill loading="eager" unoptimized/,
	);
	assert.match(
		css,
		/\.product-waitlist-lineup\s*\{[^}]*aspect-ratio: 1010 \/ 287;[^}]*background: radial-gradient\(ellipse at 50% 70%, #f9d98438/,
	);
	assert.match(
		css,
		/\.product-waitlist-side-art\s*\{[^}]*width: min\(50vw, 680px\);[^}]*right: calc\(100% \+ clamp\(46px, 5vw, 78px\)\)/,
	);
	assert.match(
		css,
		/\.product-waitlist-starfall\s*\{[^}]*animation: waitlist-starfall/,
	);
	assert.match(
		css,
		/\.product-waitlist-side-copy\s*\{[^}]*text-align: center;/,
	);
	assert.doesNotMatch(
		css,
		/waitlist-constellation-drift|product-waitlist-side-arrow/,
	);
	assert.match(
		css,
		/@media \(min-width: 768px\) and \(max-width: 1023px\)\s*\{\s*\.product-waitlist-lineup\s*\{\s*display: block;/,
	);
	const mobileWaitlistCss = css.slice(
		css.indexOf(
			"@media (max-width: 767px)",
			css.indexOf("@keyframes waitlist-sparkle"),
		),
	);
	assert.match(
		mobileWaitlistCss,
		/\.product-waitlist-lineup\s*\{[^}]*width: 100vw;[^}]*height: clamp\(116px, 34vw, 138px\)/,
	);
	assert.match(
		mobileWaitlistCss,
		/\.product-waitlist-lineup\s*\{[^}]*border-top: 0;/,
	);
	assert.match(
		mobileWaitlistCss,
		/\.product-waitlist-lineup img\s*\{[^}]*object-fit: contain;[^}]*object-position: center bottom;/,
	);
	assert.match(
		mobileWaitlistCss,
		/\.product-waitlist-lineup\s*\{[^}]*border-top: 0;/,
	);
	assert.match(
		mobileWaitlistCss,
		/\.product-waitlist-side-art\s*\{\s*display: none;/,
	);
	assert.match(
		css,
		/\.product-waitlist-lineup-glow\s*\{[^}]*filter: blur\(18px\);[^}]*animation: waitlist-lantern-glow/,
	);
	assert.match(css, /@keyframes waitlist-friends-float/);
	assert.match(
		css,
		/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.product-waitlist-lineup img,[^}]*animation: none;/,
	);
	assert.ok(read("../public/images/ponyo-plushies.png"));
});

test("home does not promote the retired Coming Soon notify shelf", () => {
	const page = read("../src/app/page.tsx");
	assert.doesNotMatch(page, /comingSoon|id="coming-soon"|HomeInterestForms|Ask us to let you know/);
});

test("size guide keeps large jellyfish and Domina quote outside the size tiles", () => {
	const home = read("../src/app/page.tsx");
	const page = read("../src/app/size-guide/page.tsx");
	const headerJellyfish = page.indexOf("{sizeGuideJellyfish.map");
	const tiles = page.indexOf('<div className="size-guide-tiles">');
	assert.ok(headerJellyfish >= 0 && tiles > headerJellyfish);
	assert.ok(page.includes('className="domina-quote-marquee"'));
	assert.ok(page.includes('className="size-guide-light"'));
	assert.doesNotMatch(home, /size-guide-tiles|size-guide-promo|domina-quote-marquee/);
});

test("homepage intro omits the plush lineup while the footer keeps its plush image", () => {
	const css = read("../src/app/theme-parity-polish.css");
	const footer = read("../src/components/layout/site-footer.tsx");
	assert.match(
		css,
		/\.store-home \.home-marketplace-intro\s*\{[^}]*border:\s*1px solid #e8d8ba;[^}]*linear-gradient\(145deg,\s*#fffdfa,\s*#fff8ee\)/s,
	);
	assert.match(
		css,
		/\.store-home \.home-category-rail-card\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s,
	);
	assert.doesNotMatch(css, /plushies-home-3\.png|home-marketplace-intro::before/);
	assert.match(
		css,
		/\.home-marketplace-intro>\*\s*\{[^}]*position: relative;[^}]*z-index: 1/,
	);
	assert.match(footer, /src="\/images\/footer-plush-lineup\.png"/);
});

test("mobile size guide has an edge-to-edge ticker and decorative jellyfish above the portraits", () => {
	const css = read("../src/app/home-size-spotlight.css");
	const page = read("../src/app/size-guide/page.tsx");
	const mobile = css.split("@media (max-width: 767px)")[1];
	assert.match(
		mobile,
		/\.domina-quote-marquee\s*\{[^}]*width: 100vw;[^}]*margin: 0 calc\(50% - 50vw\) 12px;[^}]*mask-image: none;/,
	);
	assert.match(css, /\.size-guide-mobile-jellyfish\s*\{\s*display: none;/);
	assert.match(
		mobile,
		/\.size-guide-mobile-jellyfish\s*\{[^}]*position: absolute;[^}]*display: block;[^}]*pointer-events: none;/,
	);
	assert.match(
		page,
		/className="size-guide-tiles">[\s\S]*className="size-guide-mobile-jellyfish" aria-hidden="true">[\s\S]*sizeGuideJellyfish\.slice\(0, 3\)/,
	);
	assert.match(page, /id=\{`size-guide-mobile-\$\{jellyfish\.className\}`\}/);
});

test("footer has a themed image banner, animation, and social links", () => {
	const footer = read("../src/components/layout/site-footer.tsx");
	const css = read("../src/app/footer-experience.css");
	const parity = read("../src/app/theme-parity-polish.css");
	assert.ok(footer.includes("/images/footer-plush-lineup.png"));
	assert.ok(footer.includes('className="footer-plush-lineup"'));
	assert.ok(!footer.includes('className="footer-visual"'));
	assert.ok(footer.includes('name: "Instagram"'));
	assert.ok(footer.includes('name: "TikTok"'));
	assert.ok(footer.includes('name: "YouTube"'));
	assert.ok(footer.includes('name: "Threads"'));
	assert.match(footer, /instagram\.com\/hello\.byponyo/);
	assert.match(footer, /tiktok\.com\/@hello\.byponyo/);
	assert.match(footer, /youtube\.com\/@hello\.byponyo/);
	assert.match(footer, /threads\.net\/@hello\.byponyo/);
	assert.match(footer, /Channel: hello\.byponyo/);
	assert.ok(footer.includes('className="footer-social"'));
	assert.match(
		css,
		/\.footer-plush-lineup[\s\S]*object-fit: cover;[\s\S]*object-position: center bottom;/,
	);
	assert.match(css, /@media \(min-width: 768px\) \{\s*\.footer-plush-lineup img\s*\{\s*transform: scale\(\.92\);\s*transform-origin: center bottom;/);
	assert.match(css, /\.footer-social-links/);
	assert.match(css, /\.footer-social-links\s*\{[^}]*flex-wrap:\s*nowrap;/);
	assert.match(css, /@media \(min-width: 768px\) and \(max-width: 1100px\)[\s\S]*?\.footer-social-links\s*\{[^}]*grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\);/);
	assert.match(css, /@media \(max-width: 767px\)[\s\S]*?\.footer-social-links\s*\{[^}]*grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\);/);
	assert.match(parity, /\.footer-column:nth-of-type\(1\)\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*2 \/ span 2;/);
	assert.match(parity, /\.footer-column:nth-of-type\(2\)\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*2;/);
	assert.match(parity, /\.footer-column:nth-of-type\(3\)\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*3;/);
	assert.match(
		footer,
		/className="footer-plush-lineup"[\s\S]*className="footer-social"/,
	);
});

test("product prices stay legible and six columns are scoped to detail recommendations", () => {
	const css = read("../src/app/theme-parity-polish.css").split(
		"/* Scoped product-card overflow fixes and product-detail recommendations only. */",
	)[1];
	assert.ok(css, "scoped append-only CSS section exists");
	assert.match(
		css,
		/\.shop-product-bottom \.shop-product-prices\s*\{[^}]*flex-wrap: wrap;[^}]*font-size: clamp\(15px, 10cqi, 22px\);/,
	);
	assert.match(
		css,
		/@media \(min-width: 1200px\)\s*\{\s*\.product-page \.related-products\s*>\s*\.product-grid\s*\{\s*grid-template-columns: repeat\(6, minmax\(0, 1fr\)\);/,
	);
	assert.match(css, /repeat\(2, minmax\(0, 1fr\)\)/);
	assert.match(css, /repeat\(3, minmax\(0, 1fr\)/);
});

test("desktop size guide scales square portraits rather than clipping shallow heads", () => {
	const css = read("../src/app/theme-parity-polish.css");
	assert.match(
		css,
		/a\.size-guide-tile>span\s*\{[^}]*width: min\(100%, var\(--size-portrait\)\);[^}]*height: auto;[^}]*aspect-ratio: 1;[^}]*border-radius: 50% 50% 12px 12px;/,
	);
	assert.match(
		css,
		/a\.size-guide-tile img\s*\{[^}]*object-fit: cover;[^}]*object-position: center;[^}]*transform: none;/,
	);
	const page = read("../src/app/size-guide/page.tsx");
	assert.ok(page.includes('tile.name === "XL" ? " size-guide-tile--xl" : ""'));
	assert.match(
		css,
		/\.store-home \.size-guide-tile--xl\s*\{[^}]*--size-portrait: 265px;/,
	);
	assert.ok(
		page.includes("translationKey={`shop.size.${tile.name.toLowerCase()}`}"),
	);
	assert.ok(page.includes("translationKey={`home.size.${tile.rangeKey}`}"));
});
