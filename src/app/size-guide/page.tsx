import Image from "next/image";
import Link from "next/link";
import { LocalizedText } from "@/components/layout/localization-provider";
import { SiteFrame } from "@/components/layout/site-frame";
import { getLocalizedProducts } from "@/services/localized-products.server";
import { getTranslations } from "next-intl/server";
import { JellyfishArtwork } from "@/components/home/jellyfish-artwork";

const sizeTiers = [
  { id: "small", size: "Small", image: "/images/size/small.png", min: 0, max: 25, rangeFallback: "Under 25 cm", title: "size.guide.small.title", range: "size.guide.small.range", feel: "size.guide.small.feel" },
  { id: "medium", size: "Medium", image: "/images/size/medium.png", min: 25, max: 45, rangeFallback: "25–<45 cm", title: "size.guide.medium.title", range: "size.guide.medium.range", feel: "size.guide.medium.feel" },
  { id: "large", size: "Large", image: "/images/size/large.png", min: 45, max: 70, rangeFallback: "45–<70 cm", title: "size.guide.large.title", range: "size.guide.large.range", feel: "size.guide.large.feel" },
  { id: "giant", size: "XL", image: "/images/size/giant.png", min: 70, max: Number.POSITIVE_INFINITY, rangeFallback: "70+ cm", title: "size.guide.giant.title", range: "size.guide.giant.range", feel: "size.guide.giant.feel" },
] as const;

const sizeGuideImages = {
  small: "/images/mascots/animal/puppy.png",
  medium: "/images/mascots/animal/bear.png",
  large: "/images/mascots/animal/dog.png",
  giant: "/images/mascots/animal/fox.png",
};

const sizeGuideJellyfish = [
  { className: "size-guide-hero-jellyfish--left", tone: "silver", direction: 1, delay: "-1.2s", duration: "7.2s" },
  { className: "size-guide-hero-jellyfish--right", tone: "gold", direction: -1, delay: "-3.8s", duration: "8.4s" },
  { className: "size-guide-hero-jellyfish--upper-left", tone: "silver", direction: 1, delay: "-4.9s", duration: "6.5s" },
  { className: "size-guide-hero-jellyfish--upper-right", tone: "silver", direction: -1, delay: "-2.1s", duration: "9.1s" },
  { className: "size-guide-hero-jellyfish--middle-left", tone: "silver", direction: 1, delay: "-5.7s", duration: "8.8s" },
  { className: "size-guide-hero-jellyfish--middle-right", tone: "gold", direction: -1, delay: "-3.2s", duration: "7.7s" },
  { className: "size-guide-hero-jellyfish--lower-left", tone: "silver", direction: 1, delay: "-6.3s", duration: "9.6s" },
  { className: "size-guide-hero-jellyfish--lower-right", tone: "silver", direction: -1, delay: "-.6s", duration: "6.9s" },
] as const;

function largestSideCentimeters(dimensions?: string) {
  if (!dimensions || !/\bcm\b/i.test(dimensions)) return null;
  const values = dimensions.match(/\d+(?:[.,]\d+)?/g);
  return values?.length
    ? Math.max(...values.map((value) => Number(value.replace(",", "."))))
    : null;
}

export default async function SizeGuidePage() {
  const [products, t] = await Promise.all([getLocalizedProducts(), getTranslations()]);
  const plushProducts = products.filter((product) => product.categorySlug === "plush" || product.categorySlug === "giant");
  const examples = sizeTiers.map((tier) => {
    const matches = plushProducts
      .map((product) => ({ product, centimeters: largestSideCentimeters(product.dimensions) }))
      .filter(({ centimeters }) => centimeters !== null && centimeters >= tier.min && centimeters < tier.max)
      .sort((left, right) => (left.centimeters ?? 0) - (right.centimeters ?? 0));
    return matches[0]?.product ?? null;
  });
  return (
    <SiteFrame className="store-page size-guide-page">
      <header className="size-guide-page-hero store-container">
        <div className="size-guide-page-hero-copy">
          <p className="size-guide-page-hero-eyebrow"><span aria-hidden="true">✦</span><LocalizedText translationKey="size.guide.eyebrow" fallback="THE PONYO SIZE GUIDE" /><span aria-hidden="true">✦</span></p>
          <h1><LocalizedText translationKey="size.guide.title" fallback="Find the size that feels right." /></h1>
          <p className="size-guide-page-hero-intro"><LocalizedText translationKey="size.guide.intro" fallback="Compare real product measurements, understand each size range, and find a plush that fits your space." /></p>
          <div className="size-guide-page-hero-actions">
            <Link className="shop-button shop-button-orange" href="/collections/all"><LocalizedText translationKey="size.guide.shop_all" fallback="Explore all plush" /> <span aria-hidden="true">→</span></Link>
            <span><i aria-hidden="true">✧</i><LocalizedText translationKey="size.guide.scale.eyebrow" fallback="Real catalog measurements" /></span>
          </div>
        </div>
        <div className="size-guide-page-hero-art">
          <span className="size-guide-page-hero-halo" aria-hidden="true" />
          <span className="size-guide-page-hero-ruler" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          <div className="size-guide-page-hero-product">
            <Image src="/images/size/hero.png" alt="" fill sizes="(max-width: 700px) 80vw, 38vw" />
          </div>
          <span className="size-guide-page-jellyfish size-guide-page-jellyfish--gold" aria-hidden="true"><JellyfishArtwork id="size-guide-page-gold" tone="gold" direction={-1} /></span>
          <span className="size-guide-page-sparkle size-guide-page-sparkle--one" aria-hidden="true">✦</span>
          <span className="size-guide-page-sparkle size-guide-page-sparkle--two" aria-hidden="true">✧</span>
        </div>
      </header>

      <div className="store-home">
        <section className="size-guide store-container" id="sizes">
          <header>
            <div className="domina-quote-marquee" aria-label={t("home.size.marquee_label")}>
              <div className="domina-quote-track" aria-hidden="true">
                <span>GIANT PLUSH <i>✦</i> {t("home.size.marquee_big_hugs")} <i>✦</i> {t("home.size.marquee_up_to")} <i>✦</i> <LocalizedText translationKey="home.size.domina_quote" fallback="A little more room for wonder" /></span>
                <span>GIANT PLUSH <i>✦</i> {t("home.size.marquee_big_hugs")} <i>✦</i> {t("home.size.marquee_up_to")} <i>✦</i> <LocalizedText translationKey="home.size.domina_quote" fallback="A little more room for wonder" /></span>
              </div>
            </div>
            <Link className="size-guide-promo" href="/collections/giant">
              <span className="size-guide-promo-mark" aria-hidden="true">✦</span>
              <span className="size-guide-promo-copy"><strong><LocalizedText translationKey="home.size.domina_promo_title" fallback="Explore Giant Plush" /></strong><small><LocalizedText translationKey="home.size.domina_promo_body" fallback="Room-filling plush · up to 120 cm" /></small></span>
              <span className="size-guide-promo-link"><LocalizedText translationKey="home.size.domina_promo_link" fallback="Explore" /> <span aria-hidden="true">→</span></span>
            </Link>
            {sizeGuideJellyfish.map((jellyfish) => <span key={jellyfish.className} className={`size-guide-hero-jellyfish ${jellyfish.className}`} style={{ animationDelay: jellyfish.delay, animationDuration: jellyfish.duration }} aria-hidden="true"><JellyfishArtwork id={jellyfish.className.replaceAll(" ", "-")} tone={jellyfish.tone} direction={jellyfish.direction} /></span>)}
            <span className="size-guide-eyebrow"><LocalizedText translationKey="home.size.eyebrow" fallback="THE PONYO SIZE GUIDE" /></span>
            <h2><LocalizedText translationKey="home.size.title" fallback="How big is big?" /></h2>
            <p><LocalizedText translationKey="home.size.sub" fallback="From pocket pals to room-filling giants. Tap a size to shop it." /></p>
          </header>
          <div className="size-guide-tiles">
            <div className="size-guide-light" aria-hidden="true" />
            <div className="size-guide-mobile-jellyfish" aria-hidden="true">
              {sizeGuideJellyfish.slice(0, 3).map((jellyfish, index) => <span key={jellyfish.className} className={`size-guide-hero-jellyfish size-guide-mobile-jellyfish--${index + 1}`} style={{ animationDelay: jellyfish.delay, animationDuration: jellyfish.duration }}><JellyfishArtwork id={`size-guide-mobile-${jellyfish.className}`} tone={jellyfish.tone} direction={jellyfish.direction} /></span>)}
            </div>
            {[
              { name: "Small", range: "Under 25 cm", rangeKey: "under_25", image: sizeGuideImages.small, size: "Small" },
              { name: "Medium", range: "25–45 cm", rangeKey: "range_medium", image: sizeGuideImages.medium, size: "Medium" },
              { name: "Large", range: "45–70 cm", rangeKey: "range_large", image: sizeGuideImages.large, size: "Large" },
              { name: "XL", className: "giant", range: "70 cm +", rangeKey: "range_giant", image: sizeGuideImages.giant, size: "XL" },
            ].map((tile) => <Link className={`size-guide-tile size-guide-tile--${tile.className ?? tile.name.toLowerCase()}${tile.name === "XL" ? " size-guide-tile--xl" : ""}`} href={`/collections/all?filter.p.m.ponyo.size_tier=${tile.size}`} key={tile.name}><span><Image src={tile.image} alt={t("home.size.image_alt", { size: t(`shop.size.${tile.name.toLowerCase()}`) })} fill sizes="(max-width: 640px) 30vw, 265px" /></span><strong><LocalizedText translationKey={`shop.size.${tile.name.toLowerCase()}`} fallback={tile.name} /></strong><small><LocalizedText translationKey={`home.size.${tile.rangeKey}`} fallback={tile.range} /></small></Link>)}
          </div>
          <Link className="size-guide-full-link" href="#size-guide-scale-title"><LocalizedText translationKey="size.guide.scale.title" fallback="Compare the size ranges" /> <span aria-hidden="true">→</span></Link>
        </section>
      </div>

      <section className="size-guide-page-scale store-container" aria-labelledby="size-guide-scale-title">
        <div className="size-guide-page-section-heading">
          <p className="eyebrow"><LocalizedText translationKey="size.guide.scale.eyebrow" fallback="SIDE-BY-SIDE" /></p>
          <h2 id="size-guide-scale-title"><LocalizedText translationKey="size.guide.scale.title" fallback="Compare the size ranges" /></h2>
          <p><LocalizedText translationKey="size.guide.scale.body" fallback="The bars share one scale, from the smallest pals to our largest companions." /></p>
        </div>
        <div className="size-guide-page-ruler" aria-hidden="true">
          <span>0 cm</span><span>25 cm</span><span>45 cm</span><span>70 cm</span><span>120 cm</span>
        </div>
        <div className="size-guide-page-cards">
          {sizeTiers.map((tier, index) => {
            const example = examples[index];
            const centimeters = example ? largestSideCentimeters(example.dimensions) : null;
            return <article className={`size-guide-page-card size-guide-page-card--${tier.id}`} key={tier.id}>
              <div className="size-guide-page-card-visual">
                <span className="size-guide-page-card-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="size-guide-page-measure"><LocalizedText translationKey={tier.range} fallback={tier.rangeFallback} /></span>
                <Image className="size-guide-page-reference" src={tier.image} alt="" width={480} height={480} sizes="(max-width: 560px) 85vw, (max-width: 900px) 42vw, 24vw" />
                <span className="size-guide-page-photo-ruler" aria-hidden="true"><i /><i /><i /><i /><i /></span>
              </div>
              <div className="size-guide-page-card-copy">
                <h3><LocalizedText translationKey={tier.title} fallback={tier.size} /></h3>
                <strong><LocalizedText translationKey={tier.range} fallback={tier.rangeFallback} /></strong>
                <p><LocalizedText translationKey={tier.feel} fallback="Check the listed dimensions on each product." /></p>
                {example ? <Link className="size-guide-page-example" href={`/products/${encodeURIComponent(example.id)}`}>
                  <span><small><LocalizedText translationKey="size.guide.example" fallback="Catalog example" /></small><strong>{example.name}</strong><small>{centimeters ? <><LocalizedText translationKey="size.guide.longest_side" fallback="Longest side" />: {centimeters} cm</> : tier.rangeFallback}</small></span>
                  <span aria-hidden="true">→</span>
                </Link> : <p className="size-guide-page-no-example"><LocalizedText translationKey="size.guide.no_example" fallback="There is no product in this size range in the current catalog yet." /></p>}
                <Link className="size-guide-page-shop-link" href={`/collections/all?size=${encodeURIComponent(tier.size)}`}>
                  <LocalizedText translationKey="size.guide.shop_size" fallback={`Shop ${tier.size}`} values={{ size: t(tier.title) }} /> <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>;
          })}
        </div>
      </section>

      <section className="size-guide-page-notes store-container">
        <article>
          <span className="size-guide-page-note-mark" aria-hidden="true">✦</span>
          <h2><LocalizedText translationKey="size.guide.measure.title" fallback="How to compare measurements" /></h2>
          <p><LocalizedText translationKey="size.guide.measure.body" fallback="Use the product's listed dimensions as your reference. Plush shapes vary: ears, tails, wings, and soft limbs can change how a toy sits or stretches." /></p>
        </article>
        <article>
          <span className="size-guide-page-note-mark" aria-hidden="true">♡</span>
          <h2><LocalizedText translationKey="size.guide.space.title" fallback="Think about where it will live" /></h2>
          <p><LocalizedText translationKey="size.guide.space.body" fallback="For oversized plush, check the height of shelves, doorways, and the space beside your bed or sofa before choosing." /></p>
        </article>
      </section>

      <footer className="size-guide-page-footer store-container">
        <p><LocalizedText translationKey="size.guide.footer" fallback="Measurements are listed per product; if a detail is missing, contact Ponyo before reserving." /></p>
        <Link href="/pages/contact"><LocalizedText translationKey="size.guide.contact" fallback="Ask us about sizing" /> <span aria-hidden="true">→</span></Link>
      </footer>
    </SiteFrame>
  );
}
