"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocalization } from "@/components/layout/localization-provider";
import type { Product } from "@/types/product";


export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { formatPrice, t } = useLocalization();
  const productName = t(`product.names.${product.slug}`, product.name);
  const makerName = product.makerName?.trim() || product.supplierName;
  const productPrice = formatPrice(product.priceAmount, product.currency);
  const productLinkLabel = `${t("product.action.view", `View ${productName}`, { title: productName })}. ${makerName}. ${productPrice}`;

  return (
    <div className="product-card-item">
      <article className={`shop-product-card${compact ? " is-compact" : ""}`}>
        <Link className="shop-product-card-link" href={`/products/${product.id}#product-gallery-top`} aria-label={productLinkLabel} title={`${productName} - ${makerName} - ${productPrice}`} />
        <div className="shop-product-image">
          <Image src={product.image} alt={product.imageAlt} fill sizes="(max-width: 600px) 46vw, (max-width: 1000px) 30vw, 23vw" />
        </div>
        <div className="shop-product-info">
          <span className="shop-product-title" title={productName}>{productName}</span>
          <div className="shop-product-meta"><span title={makerName}>{makerName}</span></div>
          <div className="shop-product-bottom">
            <strong className="shop-product-prices">
              <span className="shop-product-current-price">{productPrice}</span>
            </strong>
          </div>
        </div>
      </article>
    </div>
  );
}
