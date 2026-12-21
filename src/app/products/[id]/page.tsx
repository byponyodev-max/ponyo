 import type { Metadata } from "next";
 import Image from "next/image";
import Link from "next/link";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { SiteFrame } from "@/components/layout/site-frame";
import { LocalizedText } from "@/components/layout/localization-provider";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { ProductReservePanel, ProductReviews } from "@/components/product/product-community";
import { ProductGrid } from "@/components/product/product-grid";
import { ProductGallery } from "@/components/product/product-gallery";
import { withProductVariantDemo } from "@/lib/product-variant-demo";
import { transparentDemoCatalogImage } from "@/lib/product-detail-images";
import { getLocalizedProductById, getLocalizedProducts } from "@/services/localized-products.server";
import { selectRelatedProducts } from "@/lib/related-products";
import { storefrontFeatures } from "@/lib/storefront-features";

const getProductPageData = cache(async (identifier: string) => {
  const products = await getLocalizedProducts("?limit=100");
  const legacySampleSlug = identifier.startsWith("sample-")
    ? identifier.slice("sample-".length)
    : null;
  const product = products.find((item) => item.id === identifier)
    ?? products.find((item) => item.slug === identifier)
    ?? (legacySampleSlug ? products.find((item) => item.slug === legacySampleSlug) : undefined)
    ?? await getLocalizedProductById(identifier);
  return { product, products };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { product } = await getProductPageData(id);
  return product ? { title: `${product.name} – Ponyo`, description: product.description } : { title: "Plush not found" };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { product, products } = await getProductPageData(id);
  if (!product) notFound();
  if (product.id !== id) redirect(`/products/${encodeURIComponent(product.id)}`);
  const displayProduct = process.env.PONYO_VARIANT_DEMO === "true"
    ? withProductVariantDemo(product)
    : product;
  const selectedVariant = displayProduct.variants?.find((variant) => variant.id === displayProduct.variantId)
    ?? displayProduct.variants?.[0];
  const productImages = selectedVariant?.galleryImages?.length
    ? selectedVariant.galleryImages
    : displayProduct.galleryImages?.length
      ? displayProduct.galleryImages
      : [{ src: typeof displayProduct.image === "string" ? displayProduct.image : displayProduct.image.src, alt: displayProduct.imageAlt }];

  const normalizeCatalogProductImage = (relatedProduct: (typeof products)[number]) => {
    if (typeof relatedProduct.image !== "string") return relatedProduct;
    const image = transparentDemoCatalogImage({
      src: relatedProduct.image,
      alt: relatedProduct.imageAlt,
    });
    return image.src === relatedProduct.image
      ? relatedProduct
      : { ...relatedProduct, image: image.src, imageAlt: image.alt };
  };
  const related = selectRelatedProducts(products, product).map(normalizeCatalogProductImage);
  const makerProducts = product.makerSlug
    ? products
      .filter((item) => item.id !== product.id && item.makerSlug === product.makerSlug)
      .slice(0, 6)
      .map(normalizeCatalogProductImage)
    : [];
  const makerHref = product.makerSlug ? `/makers/${encodeURIComponent(product.makerSlug)}` : null;
  const makerName = product.makerName?.trim() || product.supplierName;
  const makerInitial = makerName.trim().charAt(0).toUpperCase() || "M";
  const makerStory = [product.makerStory, product.makerPhilosophy, product.makerProcess].filter(Boolean).join(" ") || null;

  return (
    <SiteFrame className="store-page product-page">
      <section className="product-detail-layout">
        <div className="product-gallery-column">
          <div className="product-gallery-hero" id="product-gallery-top">
            <ProductGallery title={product.name} images={productImages} productSlug={product.slug} />
            {product.onlyAtPonyo && <span className="product-gallery-approval-badge">
              <span className="product-gallery-approval-star" aria-hidden="true">★</span>
              <span className="product-gallery-approval-copy">
                <LocalizedText translationKey="product.proof.only_at_ponyo" fallback="Only at Ponyo" />
                <small><LocalizedText translationKey="product.proof.exclusive" fallback="Exclusive" /></small>
              </span>
            </span>}
          </div>
        </div>
        <div className="product-detail-copy"><ProductPurchasePanel product={displayProduct} />{storefrontFeatures.commerce && <p className="product-payment-caption"><LocalizedText as="span" translationKey="pages.product.payment_caption" fallback="Secure checkout powered by Ponyo." /></p>}</div>
      </section>
      <ProductReservePanel productId={product.id} shippingCountries={product.shippingCountries} reservationsOpen={product.reservationsOpen === true} />
      {product.makerSlug && <Link className="product-brand-story" href={`/makers/${encodeURIComponent(product.makerSlug)}`}>
        <span className="product-brand-story-seal" aria-hidden="true">{makerInitial}</span>
        <div className="product-brand-story-copy">
          <p className="eyebrow"><LocalizedText translationKey="product.proof.brand_spotlight" fallback="MAKER SPOTLIGHT" /></p>
          <h2>{makerName}</h2>
          <p>{makerStory ?? <LocalizedText translationKey="product.proof.brand_spotlight_note" fallback="Meet the maker and discover more of their work." />}</p>
        </div>
        <div className="product-brand-story-actions">
          <span className="product-brand-story-link"><LocalizedText translationKey="product.proof.visit_maker" fallback="Meet the maker" /> <span aria-hidden="true">→</span></span>
        </div>
      </Link>}
      <section className="product-materials-care" aria-labelledby="product-materials-care-title">
        <div className="product-materials-care-heading">
          <span className="product-materials-care-mark" aria-hidden="true">✦</span>
          <div>
            <p className="eyebrow"><LocalizedText translationKey="product.details.title" fallback="PRODUCT DETAILS" /></p>
            <h2 id="product-materials-care-title"><LocalizedText translationKey="product.details.care_title" fallback="Materials & care" /></h2>
          </div>
        </div>
        <span className="product-materials-care-illustration" aria-hidden="true">
          <Image src="/images/ponyo-animation/details/care-routine.gif" alt="" width={72} height={64} unoptimized />
        </span>
        <div className="product-materials-care-grid">
          {product.materials && <div className="product-materials-care-note">
            <p className="product-materials-care-label"><span aria-hidden="true">✧</span><strong><LocalizedText as="span" translationKey="product.details.materials" fallback="Materials" /></strong></p>
            <p>{product.materials}</p>
          </div>}
          <div className="product-materials-care-note">
            <p className="product-materials-care-label"><span aria-hidden="true">♡</span><strong><LocalizedText as="span" translationKey="product.details.care_label" fallback="Care" /></strong></p>
            <p><LocalizedText translationKey="product.details.care_body" fallback="Check the care label before washing. Keep dry and spot-clean gently when needed." /></p>
          </div>
        </div>
      </section>
      {makerProducts.length > 0 && makerHref && <section className="product-more-from-maker store-container">
        <div className="section-head">
          <div><p className="eyebrow"><LocalizedText as="span" translationKey="product.first_screen.maker" fallback="Maker" /></p><h2><LocalizedText as="span" translationKey="product.more_from_maker" fallback="More from this maker" /></h2></div>
          <Link className="text-link" href={`${makerHref}#maker-collection-title`}><LocalizedText as="span" translationKey="home.see_all" fallback="See all →" /></Link>
        </div>
        <ProductGrid products={makerProducts} className="product-more-from-maker-grid" />
      </section>}
      {storefrontFeatures.productReviews && <ProductReviews productId={product.id} />}
      {related.length > 0 && <section className="related-products store-container"><div className="section-head"><div><p className="eyebrow"><LocalizedText as="span" translationKey="pages.product.related_eyebrow" fallback="A FEW MORE TO LOVE" /></p><h2><LocalizedText as="span" translationKey="pages.product.related_title" fallback="You may also like" /></h2></div><Link className="text-link" href={`/collections/all?category=${product.categoryName.toLowerCase().replaceAll(" ", "-")}`}><LocalizedText as="span" translationKey="pages.product.see_all" fallback="See all →" /></Link></div><ProductGrid products={related} /></section>}
    </SiteFrame>
  );
}