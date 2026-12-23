import Image from "next/image";
import Link from "next/link";
import { SiteFrame } from "@/components/layout/site-frame";
import { SeasonalCampaignHero } from "@/components/home/seasonal-campaign-hero";
import { ProductShelf } from "@/components/product/product-shelf";
import { cookies, headers } from "next/headers";
import { getLocalizedProducts } from "@/services/localized-products.server";
import { LocalizedText } from "@/components/layout/localization-provider";
import { getTranslations } from "next-intl/server";
import { selectDistinctHomepageShelves, selectFeaturedMaker } from "@/lib/featured-products";
import { PONYO_API_BASE_URL, ponyoApi } from "@/services/ponyo-api.client";
import { HomeHowItWorks } from "@/components/home/home-how-it-works";
import { HomeMakerSpotlight } from "@/components/home/home-maker-spotlight";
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
  const { newDiscoveries, bestSellers, giantPlush } = selectDistinctHomepageShelves(products);
  const featuredMaker = selectFeaturedMaker(products, new Date());
  let spotlightMaker = featuredMaker;
  if (featuredMaker && PONYO_API_BASE_URL) {
    try {
      const profile = await ponyoApi.getMakerProfile(featuredMaker.slug);
      spotlightMaker = { ...featuredMaker, profileImageUrl: profile.maker.profileImageUrl };
    } catch (error) {
      console.error("Could not load the featured maker profile image.", error);
    }
  }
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

      <ProductShelf className="home-live-shelf" id="new-arrivals" eyebrow="FRESH FINDS, CHOSEN WITH CARE" title="New Discoveries" description="Meet fresh plush friends and cozy finds, chosen with care." products={newDiscoveries} href="/collections/new-arrivals" linkLabel="See all →" />

      <section className="lifestyle-break home-banner home-banner--new-drop">
        <Image src="/images/ponyo-homepage.png" alt={t("home.image_alt.lifestyle")} fill sizes="100vw" />
        <div>
          <span aria-hidden="true">✦</span>
          <h2><LocalizedText translationKey="home.banner.new_drop_title" fallback="Fresh from the makers: this month’s new drop." /></h2>
          <Link href="/collections/new-arrivals"><LocalizedText translationKey="home.banner.new_drop_cta" fallback="See what’s new →" /></Link>
        </div>
      </section>

      <ProductShelf className="home-live-shelf" id="best-sellers" eyebrow="PONYO FAVORITES" title="Best Sellers" description="A few curated favorites for now. Sales rankings are coming as Ponyo grows." products={bestSellers} href="/shop?sort=featured" linkLabel="See all →" />

      <HomeHowItWorks />

      <ProductShelf className="home-live-shelf" id="domina-products" eyebrow="Big plush, memorable presence" title="Ponyo XL" description="Meet plush pieces 70 cm and up, made for oversized hugs and cozy corners." products={giantPlush} href="/collections/giant" linkLabel="See all →" />

      <section className="lifestyle-break home-character-story home-banner home-banner--gift-guide">
        <Image src="/images/ponyo-homepage-3.png" alt={t("home.image_alt.character_story")} fill sizes="100vw" />
        <div>
          <span aria-hidden="true">♡</span>
          <h2><LocalizedText translationKey="home.banner.gift_guide_title" fallback="The Ponyo gift guide: soft surprises for every occasion." /></h2>
          <Link href="/collections/all?gift=occasion"><LocalizedText translationKey="home.banner.gift_guide_cta" fallback="Find a gift →" /></Link>
        </div>
      </section>

      {spotlightMaker && <HomeMakerSpotlight maker={spotlightMaker} />}

    </SiteFrame>
  );
}
