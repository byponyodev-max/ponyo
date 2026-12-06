import demoCatalogJson from "../../backend/app/demo_products.json";
import type { Product } from "@/types/product";
import { PONYO_API_BASE_URL, ponyoApi } from "@/services/ponyo-api.client";
import { productTranslationLocale } from "@/lib/localization-options";

type DemoMaker = {
	name: string;
	location: string;
	maker_story: string;
	philosophy: string;
	process: string;
	specialties: string[];
};

type DemoCatalog = {
	makers: Record<string, DemoMaker>;
	plush: string[][];
	giant: string[][];
	home: string[][];
	shipping_countries: Record<string, "JP" | "KR">;
};

type DemoGroup = "plush" | "giant" | "home";

const demoCatalogImageCacheVersion = "2";
const productApiPageSize = 100;
const demoCatalog = demoCatalogJson as DemoCatalog;
const demoCatalogProductCount = demoCatalog.plush.length + demoCatalog.giant.length + demoCatalog.home.length;
const demoCatalogNewestPublishedAt = Date.now();
const makerSlugs = Object.keys(demoCatalog.makers);

function previewPublishedAt(group: DemoGroup, index: number) {
	const groupOffset = group === "plush"
		? 0
		: group === "giant"
			? demoCatalog.plush.length
			: demoCatalog.plush.length + demoCatalog.giant.length;
	const catalogOrder = groupOffset + index;
	const ageInDays = demoCatalogProductCount - catalogOrder - 1;
	return new Date(demoCatalogNewestPublishedAt - ageInDays * 24 * 60 * 60 * 1000).toISOString();
}

const homeProductTypes: Record<string, string> = {
	seating: "Seating",
	cushion: "Character Cushion",
	throw: "Throw Blanket",
	rug: "Rug",
	"wall-hanging": "Wall Hanging",
	"wall-art": "Home Decor",
	lamp: "Home Decor",
	clock: "Home Decor",
	shelf: "Home Decor",
	mirror: "Home Decor",
	vase: "Home Decor",
	diffuser: "Home Decor",
	storage: "Home Decor",
	table: "Home Decor",
	cabinet: "Home Decor",
};

function slugify(value: string) {
	return value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

function makerFor(name: string) {
	let hash = 7;
	for (const character of slugify(name)) {
		hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
	}
	const slug = makerSlugs[hash % makerSlugs.length];
	return { slug, ...demoCatalog.makers[slug] };
}

function productPrice(group: DemoGroup, kind: string, index: number) {
	if (group === "plush") return 7200 + (index % 8) * 1200;
	if (group === "giant") return 18000 + (index % 8) * 2400;
	if (["seating", "shelf", "storage", "table", "cabinet"].includes(kind)) {
		return 30000 + (index % 8) * 6000;
	}
	if (["cushion", "throw"].includes(kind)) return 4800 + (index % 6) * 1200;
	if (kind === "rug") return 8400 + (index % 5) * 1800;
	return 6000 + (index % 6) * 1800;
}

function productMaterials(group: DemoGroup, kind: string): string | undefined {
	if (group === "plush" || group === "giant") {
		return "Soft polyester plush; polyester fiber fill; stitched details.";
	}
	if (kind === "cushion") return "Soft polyester fabric; plush filling; stitched details.";
	if (kind === "throw") return "Soft polyester fabric with a finished edge.";
	if (["seating", "shelf", "storage", "table", "cabinet"].includes(kind)) {
		return "Upholstery fabric with cushioned filling.";
	}
	return undefined;
}

function artToneFor(color: string): NonNullable<Product["artTone"]> {
	const normalized = color.toLowerCase();
	if (/yellow|gold|cream/.test(normalized)) return "yellow";
	if (/green|mint/.test(normalized)) return "sage";
	if (/blue|purple|lavender|grey|gray|black/.test(normalized)) return "lilac";
	return "peach";
}

function previewProduct(group: DemoGroup, row: string[], index: number): Product {
	const [sourceName = "", kind = "", color = "", rawSize = "", rawDimensions = ""] = row;
	const name = sourceName.replace(/\s+XL$/i, " Giant");
	const size = group === "giant" ? "Giant" : rawSize;
	const dimensions = group === "giant" ? rawSize : rawDimensions;
	const categoryName = group === "plush" ? "Plush" : group === "giant" ? "Giant" : "Home";
	const productType =
		group === "plush" ? "Plush" : group === "giant" ? "Giant Plush" : homeProductTypes[kind];
	const tags = ["demo", group, kind];
	if (group === "home" && kind === "cushion") tags.push("character");
	const productSlug = slugify(sourceName);
	const image = `/images/catalog/demo-seed/${productSlug}.webp?v=${demoCatalogImageCacheVersion}`;
	const maker = makerFor(sourceName);
	const description =
		group === "plush"
			? `${name} is a soft character plush with a rounded shape and stitched details.`
			: group === "giant"
				? `${name} is an oversized plush companion made for cozy corners and big hugs.`
				: `${name} adds soft texture and a playful accent to everyday spaces.`;

	return {
		id: `demo-${productSlug}`,
		sku: `PNY-${productSlug.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
		slug: productSlug,
		name,
		description,
		priceAmount: productPrice(group, kind, index),
		currency: "JPY",
		availability: "available",
		availabilityStatus: "Available",
		categoryName,
		categorySlug: group,
		productType,
		color,
		tags,
		sizeTier: size,
		size,
		dimensions,
		supplierName: `${maker.name} · ${maker.location}`,
		makerName: maker.name,
		makerSlug: maker.slug,
		makerLocation: maker.location,
		makerStory: maker.maker_story,
		makerPhilosophy: maker.philosophy,
		makerProcess: maker.process,
		makerSpecialties: maker.specialties,
		shippingCountries: [demoCatalog.shipping_countries[productSlug]],
		image,
		imageAlt: `${name}, a ${kind.replace(/-/g, " ")} ${group === "home" ? "home accent" : "plush"} shown on a white background.`,
		galleryImages: [{ src: image, alt: name }],
		artTone: artToneFor(color),
		materials: productMaterials(group, kind),
		onlyAtPonyo: false,
		reservationsOpen: true,
		productionStatus: "collecting",
		isExampleData: true,
		publishedAt: previewPublishedAt(group, index),
	};
}

export const storefrontPreviewProducts: Product[] = [
	...demoCatalog.plush.map((row, index) => previewProduct("plush", row, index)),
	...demoCatalog.giant.map((row, index) => previewProduct("giant", row, index)),
	...demoCatalog.home.map((row, index) => previewProduct("home", row, index)),
];

export async function getProducts(
	query = "",
	locale = "en",
): Promise<Product[]> {
	if (PONYO_API_BASE_URL) {
		const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
		params.set("limit", String(productApiPageSize));
		const products: Product[] = [];
		for (let page = 1; ; page += 1) {
			params.set("page", String(page));
			const pageProducts = await ponyoApi.listProducts(
				params.toString(),
				productTranslationLocale(locale),
			);
			products.push(...pageProducts);
			if (pageProducts.length < productApiPageSize) return products;
		}
	}
	if (/(?:^|[?&])sort=newest(?:&|$)/.test(query)) {
		const limit = Number(/(?:^|[?&])limit=(\d+)/.exec(query)?.[1]) || storefrontPreviewProducts.length;
		return [...storefrontPreviewProducts].reverse().slice(0, limit);
	}
	return storefrontPreviewProducts;
}

export async function getProductById(
	id: string,
	locale = "en",
): Promise<Product | undefined> {
	if (PONYO_API_BASE_URL) {
		try {
			return await ponyoApi.getProduct(id, productTranslationLocale(locale));
		} catch {
			return undefined;
		}
	}
	const products = await getProducts("", locale);
	return products.find((product) => product.id === id);
}
