"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ProductGrid } from "@/components/product/product-grid";
import { useLocalization } from "@/components/layout/localization-provider";
import type { Product } from "@/types/product";

type ProductShelfProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  products: Product[];
  href?: string;
  linkLabel?: string;
  className?: string;
  rail?: boolean;
  compact?: boolean;
  id?: string;
  decoration?: ReactNode;
};

export function ProductShelf({
  eyebrow,
  title,
  description,
  products,
  href = "/shop",
  linkLabel = "Shop all →",
  className = "",
  rail = false,
  compact = false,
  id,
  decoration,
}: ProductShelfProps) {
  const { t } = useLocalization();
  const localeKeys = id === "new-arrivals"
    ? { eyebrow: "home.shelf.new_eyebrow", title: "home.v2.new_title", description: "home.v2.new_sub" }
    : id === "best-sellers"
      ? { eyebrow: "home.best_sellers.eyebrow", title: "home.best_sellers.title", description: "home.best_sellers.sub" }
    : id === "coming-soon"
      ? { eyebrow: "home.shelf.coming_soon_eyebrow", title: "home.shelf.coming_soon_title", description: "home.shelf.coming_soon_sub" }
    : id === "more-plush"
      ? { eyebrow: "home.shelf.trending_eyebrow", title: "home.more_plush.title", description: "home.more_plush.sub" }
      : id === "domina-products"
          ? { title: "home.domina_shelf.title", eyebrow: "home.domina_shelf.eyebrow", description: "home.domina_shelf.description" }
        : id === "most-loved"
          ? { title: "home.most_loved.title", eyebrow: "home.most_loved.eyebrow", description: "home.most_loved.sub" }
          : null;
  const localizedTitle = localeKeys ? t(localeKeys.title, title) : title;
  const localizedDescription = description && localeKeys?.description ? t(localeKeys.description, description) : description;
  const localizedEyebrow = eyebrow && localeKeys?.eyebrow ? t(localeKeys.eyebrow, eyebrow) : eyebrow;
  const linkKey = id === "new-arrivals" || id === "best-sellers" || id === "more-plush" || id === "domina-products" || id === "most-loved" ? "home.v2.see_all" : id === "coming-soon" ? "home.shelf.coming_soon_link" : "home.see_all";
  const localizedLinkLabel = t(linkKey, linkLabel);
  return (
    <section id={id} className={`home-product-shelf container ${className}`.trim()}>
      <div className="section-head">
        <div>
          {localizedEyebrow && <p className="eyebrow">{localizedEyebrow}</p>}
          <h2 className="section-title">{localizedTitle}</h2>
          {localizedDescription && <p className="section-sub">{localizedDescription}</p>}
        </div>
        <Link className="view-all" href={href}>{localizedLinkLabel}</Link>
        {decoration}
      </div>
      <ProductGrid products={products} rail={rail} compact={compact} />
    </section>
  );
}
