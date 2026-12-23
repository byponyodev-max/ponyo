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

export type FeaturedMaker = {
  slug: string;
  name: string;
  story: string;
  location: string;
  profileImageUrl?: string | null;
  products: Product[];
};

/**
 * Picks one eligible maker to spotlight on the homepage. The selection rotates once per UTC day
 * while preserving a stable ordering, and always requires a story plus at least three pieces.
 */
export function selectFeaturedMaker(products: Product[], date: Date = new Date()): FeaturedMaker | null {
  const makers = new Map<string, FeaturedMaker & { featured: boolean }>();
  for (const product of uniqueProducts(products)) {
    const slug = product.makerSlug?.trim();
    if (!slug) continue;
    let maker = makers.get(slug);
    if (!maker) {
      maker = {
        slug,
        name: product.makerName?.trim() || product.brandName?.trim() || product.supplierName,
        story: "",
        location: "",
        products: [],
        featured: false,
      };
      makers.set(slug, maker);
    }
    maker.products.push(product);
    if (!maker.story && product.makerStory?.trim()) maker.story = product.makerStory.trim();
    if (!maker.location && product.makerLocation?.trim()) maker.location = product.makerLocation.trim();
    const descriptors = [...(product.tags ?? []), ...(product.makerSpecialties ?? [])].join(" ");
    maker.featured ||= /\bfeatured(?:[\s_-]?maker)?\b/i.test(descriptors);
  }
  const eligible = [...makers.values()].filter((maker) => maker.story && maker.products.length >= 3);
  eligible.sort((left, right) => Number(right.featured) - Number(left.featured) || right.products.length - left.products.length || left.name.localeCompare(right.name));
  if (eligible.length === 0) return null;
  const utcDay = Number.isFinite(date.getTime())
    ? Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000)
    : 0;
  const chosen = eligible[utcDay % eligible.length];
  if (!chosen) return null;
  return { slug: chosen.slug, name: chosen.name, story: chosen.story, location: chosen.location, products: chosen.products.slice(0, 3) };
}