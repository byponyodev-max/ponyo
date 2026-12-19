"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocalization } from "@/components/layout/localization-provider";
import { transparentDemoCatalogImage } from "@/lib/product-detail-images";
import { saveWishlist, useWishlistHandles } from "@/lib/wishlist";
import type { Product } from "@/types/product";


export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { formatPrice, t } = useLocalization();
  const savedHandles = useWishlistHandles();
  const isSaved = savedHandles.includes(product.slug);
  const productImageUrl = typeof product.image === "string" ? product.image : "";
  const productImage = transparentDemoCatalogImage({
    src: productImageUrl,
    alt: product.imageAlt,
  });
  const isTransparentCutout = productImage.src.includes("/images/catalog/demo-seed/transparent/") ||
    productImage.src.includes("/supplier-edited/");
  const productName = t(`product.names.${product.slug}`, product.name);
  const makerName = product.makerName?.trim() || product.supplierName;
  const productPrice = formatPrice(product.priceAmount, product.currency);
  const productLinkLabel = `${t("product.action.view", `View ${productName}`, { title: productName })}. ${makerName}. ${productPrice}`;

  function toggleWishlist() {
    saveWishlist(isSaved ? savedHandles.filter((slug) => slug !== product.slug) : [product.slug, ...savedHandles]);
  }

  return (
    <div className="product-card-item">
      <article className={`shop-product-card${compact ? " is-compact" : ""}`}>
        <Link className="shop-product-card-link" href={`/products/${product.id}#product-gallery-top`} aria-label={productLinkLabel} title={`${productName} - ${makerName} - ${productPrice}`} />
        <div className={`shop-product-image${isTransparentCutout ? " is-transparent-cutout" : ""}`}>
          <Image src={productImage.src} alt={productImage.alt} fill unoptimized={productImageUrl.startsWith("http")} sizes="(max-width: 600px) 46vw, (max-width: 1000px) 30vw, 23vw" />
        </div>
        <div className="shop-product-info">
          <span className="shop-product-title" title={productName}>{productName}</span>
          <div className="shop-product-meta"><span title={makerName}>{makerName}</span></div>
          <div className="shop-product-bottom">
            <strong className="shop-product-prices">
              <span className="shop-product-current-price">{productPrice}</span>
            </strong>
            <button
              type="button"
              className={`wishlist-toggle${isSaved ? " is-saved" : ""}`}
              aria-label={isSaved ? t("product.action.remove_saved", "Remove from wishlist") : t("product.action.save", "Save to wishlist")}
              aria-pressed={isSaved}
              onClick={toggleWishlist}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.8 2.5Z" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
