import type { Product } from "@/types/product";

/** Return up to six other products from the same category. */
export function selectRelatedProducts(products: Product[], product: Product): Product[] {
  const seen = new Set([product.id]);
  return products.filter((item) => {
    if (item.categoryName !== product.categoryName || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).slice(0, 6);
}