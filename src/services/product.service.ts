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

function productMaterials(group: DemoGroup, kind: string): string {
	if (group === "plush" || group === "giant") {
		return "Soft polyester plush; polyester fiber fill; stitched details.";
	}
	if (kind === "cushion") return "Soft polyester fabric; plush filling; stitched details.";
	if (kind === "throw") return "Soft polyester fabric with a finished edge.";
	if (kind === "seating") return "Upholstery fabric with cushioned filling.";
	const materials: Record<string, string> = {
		rug: "Polyester pile with a non-slip backing.",
		"wall-hanging": "Cotton fabric with embroidered details and a wooden dowel.",
		"wall-art": "Printed paper artwork with a lightweight wood frame.",
		lamp: "Metal frame with an acrylic or fabric shade.",
		clock: "Wood composite face with a quartz movement.",
		mirror: "Glass mirror with an engineered wood frame.",
		vase: "Glazed ceramic.",
		diffuser: "Glass bottle, fragrance oil, and natural reed sticks.",
		shelf: "Engineered wood with a water-based finish and metal hardware.",
		storage: "Polyester fabric with an internal support frame.",
		table: "Engineered wood with a water-based finish and metal hardware.",
		cabinet: "Engineered wood with a water-based finish and metal hardware.",
	};
	return materials[kind] ?? "Polyester fabric with an internal support frame.";
}

function centimeters(value: string) {
	const match = /\d+/.exec(value);
	if (!match) throw new Error(`Demo product dimensions must contain a measurement: ${value}`);
	return Number(match[0]);
}

function productDimensions(group: DemoGroup, kind: string, name: string, value: string) {
	const size = centimeters(value);
	if (group !== "home") return `Height ${size} × Width ${Math.round(size * 0.62)} × Depth ${Math.round(size * 0.48)} cm`;
	if (kind === "cushion") return `Width ${size} × Height ${size} × Depth ${Math.max(8, Math.round(size * 0.28))} cm`;
	if (kind === "throw") return `Width ${size} × Length ${Math.round(size * 1.15)} cm`;
	if (kind === "rug") return `Width ${size} × Length ${Math.round(size * (name.toLowerCase().includes("oval") ? 0.67 : 0.9))} cm`;
	if (kind === "wall-hanging" || kind === "wall-art") return `Width ${size} × Height ${Math.round(size * 1.2)} cm`;
	if (kind === "lamp") return `Height ${size} × Diameter ${Math.round(size * 0.58)} cm`;
	if (kind === "clock") return `Diameter ${size} cm`;
	if (kind === "mirror") return `Height ${size} × Width ${Math.round(size * 0.75)} cm`;
	if (kind === "vase") return `Height ${size} × Diameter ${Math.round(size * 0.5)} cm`;
	if (kind === "diffuser") return `Height ${size} × Diameter ${Math.max(6, Math.round(size * 0.32))} cm`;
	if (kind === "storage") return `Height ${size} × Width ${Math.round(size * 0.9)} × Depth ${Math.round(size * 0.9)} cm`;
	if (kind === "shelf") return `Height ${size} × Width ${Math.round(size * 1.6)} × Depth ${Math.round(size * 0.5)} cm`;
	if (kind === "table") return `Width ${size} × Height ${Math.round(size * 0.55)} × Depth ${Math.round(size * 0.7)} cm`;
	if (kind === "cabinet") return `Height ${size} × Width ${Math.round(size * 0.75)} × Depth ${Math.round(size * 0.4)} cm`;
	if (kind === "seating") {
		if (name.toLowerCase().includes("sofa")) return `Width ${size} × Height ${Math.round(size * 0.62)} × Depth ${Math.round(size * 0.68)} cm`;
		if (["pouf", "ottoman", "stool"].some((word) => name.toLowerCase().includes(word))) return `Height ${size} × Diameter ${Math.round(size * 1.15)} cm`;
		if (name.toLowerCase().includes("floor seat")) return `Width ${size} × Height ${Math.round(size * 0.45)} × Depth ${Math.round(size * 0.75)} cm`;
		if (name.toLowerCase().includes("bean bag")) return `Height ${size} × Width ${Math.round(size * 0.9)} × Depth ${Math.round(size * 0.9)} cm`;
		return `Height ${size} × Width ${Math.round(size * 0.82)} × Depth ${Math.round(size * 0.82)} cm`;
	}
	return `Height ${size} × Width ${Math.round(size * 0.7)} × Depth ${Math.round(size * 0.5)} cm`;
}

function productWeightGrams(group: DemoGroup, kind: string, name: string, value: string) {
	const size = centimeters(value);
	if (group === "plush") return 50 + size * 7;
	if (group === "giant") return size * 32;
	if (kind === "cushion") return 250 + size * 18;
	if (kind === "throw") return 450 + size * 7;
	if (kind === "rug") return 500 + size * 25;
	if (kind === "wall-hanging" || kind === "wall-art") return 250 + size * 12;
	if (kind === "lamp") return 350 + size * 25;
	if (kind === "clock") return 300 + size * 20;
	if (kind === "mirror") return 700 + size * 45;
	if (kind === "vase") return 500 + size * 35;
	if (kind === "diffuser") return 200 + size * 15;
	if (kind === "storage") return 400 + size * 35;
	if (kind === "shelf") return 2500 + size * 60;
	if (kind === "table") return 3500 + size * 85;
	if (kind === "cabinet") return 6500 + size * 100;
	if (kind === "seating") {
		if (name.toLowerCase().includes("sofa")) return size * 140;
		if (name.toLowerCase().includes("chair")) return size * 105;
		if (name.toLowerCase().includes("bean bag")) return size * 70;
		if (name.toLowerCase().includes("floor seat")) return size * 45;
		if (["pouf", "ottoman", "stool"].some((word) => name.toLowerCase().includes(word))) return size * 55;
		return 1800 + size * 35;
	}
	return 300 + size * 15;
}

function productEditionCount(group: DemoGroup, index: number) {
	if (group === "giant") return 60 + (index % 8) * 10;
	if (group === "plush") return 240 + (index % 10) * 20;
	return 100 + (index % 10) * 25;
}

function productEstimatedDeliveryDate(index: number) {
	const now = new Date();
	const monthIndex = now.getUTCMonth() + 3 + (index % 4);
	const year = now.getUTCFullYear() + Math.floor(monthIndex / 12);
	const month = monthIndex % 12;
	return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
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
	const name = sourceName.replace(/\s+(?:XL|Giant)$/i, " Ponyo XL");
	const size = group === "giant" ? "XL" : rawSize;
	const rawMeasurement = group === "giant" ? rawSize : rawDimensions;
	const dimensions = productDimensions(group, kind, name, rawMeasurement);
	const categoryName = group === "plush" ? "Plush" : group === "giant" ? "Ponyo XL" : "Home";
	const productType =
		group === "plush" ? "Plush" : group === "giant" ? "Ponyo XL Plush" : homeProductTypes[kind];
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
		weightGrams: productWeightGrams(group, kind, name, rawMeasurement),
		editionCount: productEditionCount(group, index),
		estimatedDeliveryDate: productEstimatedDeliveryDate(index),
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
