"use client";

import Image from "next/image";
import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { useLocalization } from "@/components/layout/localization-provider";
import type { FeaturedMaker } from "@/lib/featured-products";

export function HomeMakerSpotlight({ maker }: { maker: FeaturedMaker }) {
  const { t } = useLocalization();
  const profileHref = `/makers/${encodeURIComponent(maker.slug)}`;
  const makerInitial = maker.name.trim().charAt(0).toUpperCase() || "P";

  return (
    <section className="home-maker-spotlight container" id="featured-maker" aria-labelledby="home-maker-spotlight-title">
      <div className="home-maker-spotlight-intro">
        <Link className="home-maker-spotlight-photo" href={profileHref} aria-label={maker.name}>
          {maker.profileImageUrl
            ? <Image src={maker.profileImageUrl} alt="" fill sizes="(min-width: 1024px) 300px, 70vw" unoptimized />
            : <span className="home-maker-spotlight-monogram" aria-hidden="true">{makerInitial}<i>✦</i></span>}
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
        <div className="home-maker-spotlight-products">
          <ProductGrid products={maker.products} preserveOrder />
          <Link
            className="home-maker-spotlight-see-all"
            href={profileHref}
            aria-label={`${maker.name}: ${t("home.see_all_short", "See all")}`}
          >
            <span className="home-maker-spotlight-see-all-mark" aria-hidden="true">✦</span>
            <span className="home-maker-spotlight-see-all-label">{t("home.see_all_short", "See all")}</span>
            <span className="home-maker-spotlight-see-all-arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
