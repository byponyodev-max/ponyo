import type { Product } from "@/types/product";
import { storefrontFeatures } from "@/lib/storefront-features";

export type ProductShippingStatus = "deliverable" | "unavailable" | "unconfirmed";

export function getProductShippingStatus(product: Product, country: string): ProductShippingStatus {
	return getShippingStatus(product.shippingCountries, country);
}

export function isProductUnavailableForCountry(product: Product, country: string): boolean {
	const shippingStatus = getProductShippingStatus(product, country);
	if (shippingStatus === "unavailable") return true;
	if (storefrontFeatures.productReservations && product.reservationsOpen !== undefined) {
		return shippingStatus !== "deliverable" || !product.reservationsOpen;
	}
	if (product.availability === "unavailable") return true;
	if (["Coming Soon", "Waitlist", "Unavailable"].includes(product.availabilityStatus ?? "")) return true;
	return Boolean(
		product.variants?.length &&
		product.variants.every((variant) => variant.availability === "unavailable"),
	);
}

export function isProductAvailableForCountry(product: Product, country: string): boolean {
	if (storefrontFeatures.productReservations && product.reservationsOpen !== undefined) {
		return getProductShippingStatus(product, country) === "deliverable" && product.reservationsOpen;
	}
	return getProductShippingStatus(product, country) === "deliverable"
		&& product.availability === "available"
		&& !isProductUnavailableForCountry(product, country);
}

export function filterProductsByCountryAvailability(
	products: Product[],
	country: string,
	availability: "available" | "unavailable",
): Product[] {
	return products.filter((product) => availability === "available"
		? isProductAvailableForCountry(product, country)
		: isProductUnavailableForCountry(product, country));
}

export function getShippingStatus(shippingCountries: string[] | null | undefined, country: string): ProductShippingStatus {
	if (shippingCountries == null) return "unconfirmed";
	return shippingCountries.includes(country) ? "deliverable" : "unavailable";
}

export function sortProductsByDelivery(products: Product[], country: string): Product[] {
	return products
		.map((product, index) => ({ product, index }))
		.sort((a, b) => {
			const aRank = getProductShippingStatus(a.product, country) === "deliverable" ? 0 : 1;
			const bRank = getProductShippingStatus(b.product, country) === "deliverable" ? 0 : 1;
			return aRank - bRank || a.index - b.index;
		})
		.map(({ product }) => product);
}
