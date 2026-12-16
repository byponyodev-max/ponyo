import type { Product } from "@/types/product";

export type ProductCategoryDefinition = {
  slug: string;
  name: string;
};

export const PRODUCT_CATEGORY_DEFINITIONS: ProductCategoryDefinition[] = [
  { slug: "plush", name: "Plush" },
  { slug: "giant", name: "Ponyo XL" },
  { slug: "home", name: "Soft home" },
];

export const PRODUCT_CATEGORY_ROOT_SLUGS = PRODUCT_CATEGORY_DEFINITIONS.map(({ slug }) => slug);

const legacyCategorySlugs: Record<string, string> = {
  "plush-toys": "plush",
  "collectible-plush": "plush",
  "character-plush": "plush",
  oversized: "giant",
  "giant-plush": "giant",
  "oversized-soft-objects": "home",
  cushions: "home",
  "designer-cushions": "home",
  "character-pillows": "home",
  "soft-furniture": "home",
  chairs: "home",
  beds: "home",
  seating: "home",
  "wall-decor": "home",
  "domina-xl": "giant",
  "ponyo-xl": "giant",
};

const homeCategorySlugs = new Set([
  "home",
  "oversized-soft-objects",
  "cushions",
  "designer-cushions",
  "character-pillows",
  "soft-furniture",
  "chairs",
  "beds",
  "seating",
  "wall-decor",
]);

const categoryTranslationKeys: Record<string, string> = {
  plush: "shop.category.plush_toys",
  giant: "shop.category.ponyo_xl",
  home: "shop.category.soft_home",
};

function measuredCentimeters(product: Pick<Product, "dimensions" | "size">) {
  const text = `${product.dimensions ?? ""} ${product.size ?? ""}`;
  const matches = text.matchAll(/(\d+(?:[.,]\d+)?(?:\s*[x×]\s*(?:height|width|depth|length|diameter)?\s*\d+(?:[.,]\d+)?){0,2})\s*(mm|cm|m|inches?|in\b|")/gi);
  let largest: number | null = null;
  for (const match of matches) {
    const values = match[1].match(/\d+(?:[.,]\d+)?/g)?.map((value) => Number(value.replace(",", "."))) ?? [];
    const unit = match[2].toLowerCase();
    const factor = unit === "mm" ? 0.1 : unit === "m" ? 100 : unit.startsWith("in") || unit === '"' ? 2.54 : 1;
    for (const value of values) {
      const centimeters = value * factor;
      if (Number.isFinite(centimeters)) largest = Math.max(largest ?? 0, centimeters);
    }
  }
  return largest;
}

export function normalizeProductCategorySlug(slug: string) {
  return legacyCategorySlugs[slug] ?? slug;
}

export function getProductCategorySlug(
  product: Pick<Product, "tags" | "sizeTier" | "size" | "dimensions" | "productType" | "categoryName" | "categorySlug">,
) {
  const measuredSize = measuredCentimeters(product);
  if (measuredSize !== null) {
    if (measuredSize >= 70) return "giant";
    const measuredCategory = `${product.categoryName} ${product.productType ?? ""}`.trim().toLowerCase();
    return homeCategorySlugs.has((product.categorySlug ?? "").trim().toLowerCase())
      || /\b(cushions?|pillows?|chairs?|beds?|seating|furniture|wall|decor|home|soft objects?)\b/.test(measuredCategory)
      ? "home"
      : "plush";
  }

  const legacySlug = (product.categorySlug ?? "").trim().toLowerCase();
  if (homeCategorySlugs.has(legacySlug)) return "home";

  const text = `${product.categoryName} ${product.productType ?? ""}`.trim().toLowerCase();
  if (/\b(cushions?|pillows?|chairs?|beds?|seating|furniture|wall|decor|home|soft objects?)\b/.test(text)) return "home";

  const normalizedSlug = normalizeProductCategorySlug(legacySlug);
  if (normalizedSlug === "giant" || isGiantProduct(product)) return "giant";
  return "plush";
}

export function isGiantProduct(
  product: Pick<Product, "tags" | "sizeTier" | "size" | "dimensions" | "productType" | "categoryName">,
) {
  const measuredSize = measuredCentimeters(product);
  if (measuredSize !== null) return measuredSize >= 70;

  const size = (product.sizeTier ?? product.size ?? "").trim().toLowerCase();
  const productType = (product.productType ?? "").trim().toLowerCase();
  const categoryName = product.categoryName.trim().toLowerCase();

  return product.tags?.some((tag) => ["giant", "domina-xl"].includes(tag.toLowerCase()))
    || size.startsWith("giant")
    || size.startsWith("xl")
    || /\b(?:giant|xl)\b/.test(productType)
    || categoryName.includes("giant")
    || categoryName.includes("oversized");
}

export function productCategoryTranslationKey(slug: string) {
  return categoryTranslationKeys[slug] ?? `shop.category.${slug.replaceAll("-", "_")}`;
}

export function orderProductCategories<T extends { slug: string }>(categories: T[]) {
  const order = new Map(PRODUCT_CATEGORY_DEFINITIONS.map(({ slug }, index) => [slug, index]));
  return [...categories].sort((left, right) =>
    (order.get(left.slug) ?? Number.MAX_SAFE_INTEGER) - (order.get(right.slug) ?? Number.MAX_SAFE_INTEGER),
  );
}

export function selectBalancedNewArrivals(products: Product[], limit = 20) {
  const productsByCategory = new Map<string, Product[]>(
    PRODUCT_CATEGORY_ROOT_SLUGS.map((slug) => [slug, []]),
  );
  for (const product of products) {
    productsByCategory.get(getProductCategorySlug(product))?.push(product);
  }

  const nextIndexByCategory = new Map(PRODUCT_CATEGORY_ROOT_SLUGS.map((slug) => [slug, 0]));
  const selected: Product[] = [];
  while (selected.length < limit) {
    let added = false;
    for (const slug of PRODUCT_CATEGORY_ROOT_SLUGS) {
      const index = nextIndexByCategory.get(slug) ?? 0;
      const product = productsByCategory.get(slug)?.[index];
      if (!product) continue;
      selected.push(product);
      nextIndexByCategory.set(slug, index + 1);
      added = true;
      if (selected.length === limit) break;
    }
    if (!added) break;
  }
  return selected;
}
