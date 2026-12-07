import Image from "next/image";
import Link from "next/link";
import { SiteFrame } from "@/components/layout/site-frame";
import { SeasonalCampaignHero } from "@/components/home/seasonal-campaign-hero";
import { ProductShelf } from "@/components/product/product-shelf";
import { cookies, headers } from "next/headers";
import { getLocalizedProducts } from "@/services/localized-products.server";
import { LocalizedText } from "@/components/layout/localization-provider";
import { getTranslations } from "next-intl/server";
import { getProductCategorySlug, selectBalancedNewArrivals } from "@/lib/product-categories";
import { filterProductsByCountryAvailability } from "@/lib/product-shipping";
import { resolveRegionCountry } from "@/lib/localization-options";
import { getSeasonalCampaign } from "@/lib/seasonal-campaign";

export default async function Home() {
  const [t, cookieStore, requestHeaders] = await Promise.all([getTranslations(), cookies(), headers()]);
  const country = resolveRegionCountry(
    cookieStore.get("ponyo-country")?.value,
    [requestHeaders.get("cf-ipcountry"), requestHeaders.get("x-vercel-ip-country")],
    requestHeaders.get("accept-language"),
  );
  const catalogProducts = await getLocalizedProducts("sort=newest&limit=100");
  const products = filterProductsByCountryAvailability(catalogProducts, country, "available");
  const giantProducts = products.filter((product) => getProductCategorySlug(product) === "giant").slice(0, 6);
  const arrivals = selectBalancedNewArrivals(products, 6);
  const bestSellerPreview = ["plush", "giant"].flatMap((category) =>
    products.filter((product) => getProductCategorySlug(product) === category).slice(0, 3),
  );
  const initialCampaign = getSeasonalCampaign(new Date());

  return (
    <SiteFrame className="store-home">
      <div className="home-jellyfish-float-field" aria-hidden="true">
        <span className="home-jellyfish-floater home-jellyfish-floater--main"><Image src="/ponyo-jellyfish.svg" alt="" width={64} height={64} /></span>
        <span className="home-jellyfish-floater home-jellyfish-floater--friend"><Image src="/ponyo-jellyfish.svg" alt="" width={46} height={46} /></span>
        <span className="home-jellyfish-floater home-jellyfish-floater--tiny"><Image src="/ponyo-jellyfish.svg" alt="" width={36} height={36} /></span>
      </div>
      <div className="home-sparkle-rain-region">
        <SeasonalCampaignHero initialCampaign={initialCampaign} />
      </div>

      <ProductShelf className="home-live-shelf" id="new-arrivals" eyebrow="FRESH FINDS, CHOSEN WITH CARE" title="New Discoveries" description="Meet fresh plush friends and cozy finds, chosen with care." products={arrivals} href="/collections/new-arrivals" linkLabel="See all →" />

      <section className="lifestyle-break">
        <Image src="/images/ponyo-homepage.png" alt={t("home.image_alt.lifestyle")} fill sizes="100vw" />
        <div><span aria-hidden="true">🧸</span><h2><LocalizedText translationKey="home.lifestyle.title" fallback="Soft toys that make a space yours." /></h2><Link href="/shop"><LocalizedText translationKey="home.lifestyle.cta" fallback="Explore all collections →" /></Link></div>
      </section>

      <ProductShelf className="home-live-shelf" id="best-sellers" eyebrow="PONYO FAVORITES" title="Best Sellers" description="A few curated favorites for now. Sales rankings are coming as Ponyo grows." products={bestSellerPreview} href="/shop?sort=featured" linkLabel="See all →" />

      <section className="lifestyle-break home-character-story">
        <Image src="/images/ponyo-homepage-3.png" alt={t("home.image_alt.character_story")} fill sizes="100vw" />
        <div>
          <span aria-hidden="true">✦</span>
          <h2><LocalizedText translationKey="home.character_story.title" fallback="A softer kind of joy, for every day." /></h2>
          <Link href="/collections/plush"><LocalizedText translationKey="home.character_story.cta" fallback="Meet your plush friend →" /></Link>
        </div>
      </section>

      <ProductShelf className="home-live-shelf" id="domina-products" eyebrow="Big plush, memorable presence" title="Giant Plush" description="Meet oversized plush companions that bring a little more joy to your space." products={giantProducts} href="/collections/giant" linkLabel="See all →" />

    </SiteFrame>
  );
}
