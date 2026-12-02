import type { Product } from "@/types/product";

export type ProductCategoryDefinition = {
  slug: string;
  name: string;
};

export const PRODUCT_CATEGORY_DEFINITIONS: ProductCategoryDefinition[] = [
  { slug: "plush", name: "Plush" },
  { slug: "giant", name: "Giant" },
  { slug: "home", name: "Home" },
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
  giant: "shop.category.giant_plush",
  home: "shop.category.home",
};

export function normalizeProductCategorySlug(slug: string) {
  return legacyCategorySlugs[slug] ?? slug;
}

export function getProductCategorySlug(
  product: Pick<Product, "tags" | "sizeTier" | "size" | "productType" | "categoryName" | "categorySlug">,
) {
  const legacySlug = (product.categorySlug ?? "").trim().toLowerCase();
  if (homeCategorySlugs.has(legacySlug)) return "home";

  const text = `${product.categoryName} ${product.productType ?? ""}`.trim().toLowerCase();
  if (/\b(cushions?|pillows?|chairs?|beds?|seating|furniture|wall|decor|home|soft objects?)\b/.test(text)) return "home";

  const normalizedSlug = normalizeProductCategorySlug(legacySlug);
  if (normalizedSlug === "giant" || isDominaXLProduct(product)) return "giant";
  return "plush";
}

export function isDominaXLProduct(
  product: Pick<Product, "tags" | "sizeTier" | "size" | "productType" | "categoryName">,
) {
  const size = (product.sizeTier ?? product.size ?? "").trim().toLowerCase();
  const productType = (product.productType ?? "").trim().toLowerCase();
  const categoryName = product.categoryName.trim().toLowerCase();

  return product.tags?.some((tag) => tag.toLowerCase() === "domina-xl")
    || size.startsWith("xl")
    || /\bxl\b/.test(productType)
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
