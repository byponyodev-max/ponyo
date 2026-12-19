import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/product-detail-images.ts", import.meta.url), "utf8");
const context = { exports: {} };
vm.runInNewContext(
	ts.transpileModule(source, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText,
	context,
);
const { transparentDemoCatalogImage, transparentDemoCatalogImageSource } = context.exports;

test("demo-seed WebP gallery sources use their transparent PNG and retain query strings", () => {
	assert.equal(
		transparentDemoCatalogImageSource("/images/catalog/demo-seed/cloud-cubbies-shelf.webp?v=2"),
		"/images/catalog/demo-seed/transparent/cloud-cubbies-shelf.png?v=2",
	);
});

test("non-demo, non-WebP, and already-transparent image sources are unchanged", () => {
	for (const src of [
		"/images/catalog/lineup/mochi-cloud.png",
		"/images/catalog/demo-seed/cloud-cubbies-shelf.png",
		"/images/catalog/demo-seed/transparent/cloud-cubbies-shelf.png",
		"https://cdn.example.com/images/catalog/demo-seed/cloud-cubbies-shelf.webp",
	]) {
		assert.equal(transparentDemoCatalogImageSource(src), src);
	}
});

test("transparent demo images no longer describe the removed white background", () => {
	const image = transparentDemoCatalogImage({
		src: "/images/catalog/demo-seed/cloud-cubbies-shelf.webp?v=2",
		alt: "Cloud Cubbies Shelf, a shelf home accent shown on a white background.",
	});
	assert.equal(image.src, "/images/catalog/demo-seed/transparent/cloud-cubbies-shelf.png?v=2");
	assert.equal(image.alt, "Cloud Cubbies Shelf, a shelf home accent");
});

test("product cards use transparent demo cutouts and keep their image area transparent", () => {
	const productCard = readFileSync(new URL("../src/components/product/product-card.tsx", import.meta.url), "utf8");
	const styles = readFileSync(new URL("../src/app/home-editorial.css", import.meta.url), "utf8");
	assert.match(productCard, /transparentDemoCatalogImage\(\{\s*src:\s*productImageUrl,\s*alt:\s*product\.imageAlt,\s*\}\)/s);
	assert.match(productCard, /productImage\.src\.includes\("\/images\/catalog\/demo-seed\/transparent\/"\)/);
	assert.match(productCard, /<Image src=\{productImage\.src\} alt=\{productImage\.alt\}/);
	assert.match(styles, /\.store-main:not\(\.product-page\) \.shop-product-image\.is-transparent-cutout\s*\{\s*background:\s*transparent;/);
});
