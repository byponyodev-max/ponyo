import type { Product } from "@/types/product";
import { getProductCategorySlug, selectBalancedNewArrivals } from "@/lib/product-categories";

/** Variants of a product must not take up multiple editorial preview slots. */
export function uniqueProducts(products: Product[]) {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  return products.filter((product) => {
    if (ids.has(product.id) || (product.slug && slugs.has(product.slug))) return false;
    ids.add(product.id);
    if (product.slug) slugs.add(product.slug);
    return true;
  });
}

export function selectDistinctHomepageShelves(products: Product[]) {
  const candidates = uniqueProducts(products);
  const giantPlush = candidates
    .filter((product) => getProductCategorySlug(product) === "giant")
    .slice(0, 6);
  const nonGiantCandidates = candidates.filter((product) => getProductCategorySlug(product) !== "giant");
  const newDiscoveries = selectBalancedNewArrivals(nonGiantCandidates, 6);
  const reservedIds = new Set([...giantPlush, ...newDiscoveries].map(({ id }) => id));
  const bestSellers = selectBalancedNewArrivals(
    nonGiantCandidates.filter((product) => !reservedIds.has(product.id)),
    6,
  );

  return { newDiscoveries, bestSellers, giantPlush };
}