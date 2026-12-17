"use client";

import Image from "next/image";
import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { useLocalization } from "@/components/layout/localization-provider";
import type { FeaturedMaker } from "@/lib/featured-products";

export function HomeMakerSpotlight({ maker }: { maker: FeaturedMaker }) {
  const { t } = useLocalization();
  const portrait = maker.products[0];
  const profileHref = `/makers/${encodeURIComponent(maker.slug)}`;

  return (
    <section className="home-maker-spotlight container" id="featured-maker" aria-labelledby="home-maker-spotlight-title">
      <div className="home-maker-spotlight-intro">
        <Link className="home-maker-spotlight-photo" href={profileHref} aria-label={maker.name}>
          <Image
            src={portrait.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 420px, 90vw"
            unoptimized={typeof portrait.image === "string" && portrait.image.startsWith("http")}
          />
        </Link>
        <div className="home-maker-spotlight-copy">
          <p className="eyebrow">{t("home.maker.eyebrow", "MEET THE MAKER")}</p>
          <h2 className="section-title" id="home-maker-spotlight-title">{maker.name}</h2>
          {maker.location && <p className="home-maker-spotlight-location">{maker.location}</p>}
          <p className="home-maker-spotlight-story">{maker.story}</p>
          <Link className="home-maker-spotlight-link" href={profileHref}>
            {t("home.maker.cta", "Visit the studio →")}
          </Link>
        </div>
      </div>
      <div className="home-maker-spotlight-pieces">
        <p className="home-maker-spotlight-pieces-label">{t("home.maker.pieces_label", "Three pieces from {{name}}", { name: maker.name })}</p>
        <ProductGrid products={maker.products} preserveOrder />
      </div>
    </section>
  );
}
