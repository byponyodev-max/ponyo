"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocalization } from "@/components/layout/localization-provider";
import { regionName } from "@/lib/localization-options";
import { getProductShippingStatus } from "@/lib/product-shipping";
import { storefrontFeatures } from "@/lib/storefront-features";
import type { CartItem } from "@/lib/cart";
import type { Product } from "@/types/product";

export function ProductPurchasePanel({ product }: { product: Product }) {
  const router = useRouter();
  const { country, formatPrice, language, t } = useLocalization();
  const productName = t(`product.names.${product.slug}`, product.name);
  const productDescription = t(`product.descriptions.${product.slug}`, product.description);
  const missingFact = t("product.first_screen.not_provided", "Not provided");
  const sizeGuideLabel = t("product.options.size_guide", "Size guide");
  const makerName = product.makerName?.trim() || product.supplierName.trim() || missingFact;
  const sizeInCm = [product.dimensions, product.size].find((value) => value?.trim() && /\d/.test(value))?.trim() ?? null;
  const deliveryMonth = formatDeliveryMonth(product.estimatedDeliveryDate, language);
  const firstScreenFacts = [
    { key: "size_cm", label: t("product.first_screen.size_cm", "Size (cm)"), value: sizeInCm },
    {
      key: "weight",
      label: t("product.first_screen.weight", "Weight"),
      value: product.weightGrams != null && product.weightGrams >= 0
        ? `${new Intl.NumberFormat(language).format(product.weightGrams)} g`
        : null,
    },
    { key: "delivery_month", label: t("product.first_screen.delivery_month", "Delivery month"), value: deliveryMonth },
    {
      key: "number_made",
      label: t("product.first_screen.number_made", "Number made"),
      value: product.editionCount != null && product.editionCount >= 0
        ? new Intl.NumberFormat(language).format(product.editionCount)
        : null,
    },
  ];
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState(product.variantId ?? product.variants?.[0]?.id ?? "");
  const [shareMessage, setShareMessage] = useState("");
  const selectedVariant = product.variants?.find((variant) => variant.id === selectedVariantId) ?? product.variants?.[0];
  const price = selectedVariant?.priceAmount ?? product.priceAmount;
  const currency = selectedVariant?.currency ?? product.currency;
  const compareAtAmount = selectedVariant?.compareAtAmount ?? product.compareAtAmount;
  const availability = selectedVariant?.availability ?? product.availability;
  const shippingStatus = getProductShippingStatus(product, country);
  const shippingCountry = regionName(country, language, country);
  const shippingStatusLabel = shippingStatus === "deliverable"
    ? t("product.shipping.deliverable", "Ships to {{country}}", { country: shippingCountry })
    : shippingStatus === "unavailable"
      ? t("product.shipping.unavailable", "Not shipping to {{country}}", { country: shippingCountry })
      : t("product.shipping.unconfirmed", "Shipping destinations not confirmed");
  const sku = selectedVariant?.sku ?? product.sku;
  const optionGroups = Object.entries(product.variants?.reduce<Record<string, string[]>>((groups, variant) => {
    for (const [name, value] of Object.entries(variant.options ?? {})) {
      const current = groups[name] ?? [];
      if (value && !current.includes(value)) groups[name] = [...current, value];
    }
    return groups;
  }, {}) ?? {});
  if (!optionGroups.some(([name]) => /color|colour/i.test(name)) && product.color) optionGroups.unshift(["Color", [product.color]]);
  const displaySize = product.size ?? [product.sizeTier, product.dimensions].filter(Boolean).join(" · ");
  if (!optionGroups.some(([name]) => /size/i.test(name)) && displaySize) optionGroups.push(["Size", [displaySize]]);
  const productHasVariantOption = (name: string, value: string) => product.variants?.some((variant) => variant.options?.[name] === value) ?? false;

  function makeCartItem(): CartItem {
    const image = typeof product.image === "string" ? product.image : product.image.src;
    return {
        id: selectedVariant?.id ?? product.variantId ?? product.id,
        catalogId: product.id,
        variantId: selectedVariant?.id ?? product.variantId,
        slug: product.slug,
        name: productName,
        maker: product.supplierName,
        price,
        currency,
        image,
        imageAlt: product.imageAlt,
        qty: quantity,
      };
  }

  function addToCart() {
    const item = makeCartItem();
    window.dispatchEvent(new CustomEvent("ponyo:add-to-cart", { detail: item }));
  }

  function buyNow() {
    if (waitlistEligible) return;
    const item = makeCartItem();
    try {
      window.sessionStorage.setItem("ponyo:buy-now-item", JSON.stringify(item));
    } catch {
      // The cart remains usable if session storage is disabled.
    }
    router.push("/checkout?buyNow=1");
  }

  function scrollToProductSection(event: React.MouseEvent<HTMLAnchorElement>, targetId: string) {
    const target = document.getElementById(targetId);
    if (!target) return;
    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
    window.history.replaceState(null, "", `#${targetId}`);
  }

  async function shareProduct() {
    setShareMessage("");
    const shareData = { title: productName, text: productDescription, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(shareData.url);
        setShareMessage(t("product.share.copied", "Product link copied."));
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(shareData.url);
        setShareMessage("Product link copied.");
      } catch {
        setShareMessage(t("product.share.copy_fallback", "Copy this page link to share this plush."));
      }
    }
  }

  function selectOption(optionName: string, value: string) {
    const options = Object.fromEntries(optionGroups.map(([name]) => [name, name === optionName ? value : selectedVariant?.options?.[name]]));
    const match = product.variants?.find((variant) => Object.entries(options).every(([name, selected]) => !selected || variant.options?.[name] === selected));
    if (match) {
      setSelectedVariantId(match.id);
      if (match.galleryImages?.length) {
        window.dispatchEvent(new CustomEvent("ponyo:product-variant-change", { detail: { images: match.galleryImages } }));
      }
    }
  }

  const waitingStatuses = ["Coming Soon", "Waitlist", "Unavailable"];
  const waitlistEligible = availability === "unavailable" || waitingStatuses.includes(product.availabilityStatus ?? "");
  const statusLabel = storefrontFeatures.productReservations
    ? shippingStatus === "deliverable"
      ? product.reservationsOpen
        ? t("product.status.reservation_open", "Reservation open")
        : t("product.status.reservation_closed", "Reservations closed")
      : t("product.status.interest_open", "Interest open")
    : product.availabilityStatus === "Coming Soon"
    ? t("product.status.coming_soon", "Coming soon")
    : product.availabilityStatus === "Waitlist"
      ? t("product.status.waitlist", "Join waitlist")
      : waitlistEligible
        ? t("product.status.unavailable", "Currently unavailable")
        : t("product.status.available", "Available to order");
  const previewOnly = Boolean(selectedVariant?.previewOnly);
  const hideOpenReservationStatus = storefrontFeatures.productReservations && shippingStatus === "deliverable" && product.reservationsOpen;

  return (
    <>
      <div className="product-purchase-panel">
        {!hideOpenReservationStatus && <div className="product-status-badges"><p className={`product-availability${waitlistEligible ? " is-muted" : ""}`}><span />{statusLabel}</p></div>}
        <div className="product-title-row"><div><h1>{productName}</h1></div><div className="product-heading-actions"><button className="product-share-button" type="button" onClick={() => void shareProduct()} aria-label={t("product.action.share", "Share this plush")}><ShareIcon /></button></div></div>
        {shareMessage && <p className="product-share-message" role="status">{shareMessage}</p>}
        <p className="product-detail-price">{formatPrice(price, currency)}{compareAtAmount && <del>{formatPrice(compareAtAmount, currency)}</del>}</p>
        {optionGroups.length > 0
          ? <div className="product-option-fields">
            {optionGroups.map(([name, values]) => (
              <fieldset className={`product-option-group${/color|colour/i.test(name) ? " is-color-option" : /size/i.test(name) ? " is-size-option" : ""}`} key={name}>
                <legend>
                  {/color|colour/i.test(name) ? t("product.options.color", "Color") : /size/i.test(name) ? t("product.options.size", "Size") : name}
                  <span>{selectedVariant?.options?.[name] ?? values[0]}</span>
                  {/size/i.test(name) && <Link className="product-size-guide-link" href="/size-guide">{sizeGuideLabel}</Link>}
                </legend>
                <div className="product-option-values">{values.map((value) => {
                  const isSelected = selectedVariant?.options?.[name] === value;
                  const hasVariant = productHasVariantOption(name, value);
                  const unavailable = hasVariant && !product.variants?.some((variant) => (variant.availability !== "unavailable" || storefrontFeatures.productReservations && product.reservationsOpen) && variant.options?.[name] === value);
                  const colorStyle = /color|colour/i.test(name) ? { "--option-color": colorFill(value) } as CSSProperties : undefined;
                  return <button key={value} type="button" style={colorStyle} className={`${isSelected || (!hasVariant && values.length === 1) ? "is-selected" : ""}${unavailable ? " is-unavailable" : ""}`} aria-pressed={isSelected || (!hasVariant && values.length === 1)} disabled={unavailable || !hasVariant && values.length === 1} onClick={() => selectOption(name, value)}>{/color|colour/i.test(name) && <span className="product-color-swatch" style={{ background: colorFill(value) }} aria-hidden="true" data-color={value.toLowerCase()} />}{value}</button>;
                })}</div>
              </fieldset>
            ))}
          </div>
          : <div className="product-option-fields">
            {product.color && <fieldset className="product-option-group is-color-option"><legend>{t("static.product.color", "Color")}<span>{product.color}</span></legend><div className="product-option-values"><span className="product-option-current"><span className="product-color-swatch" data-color={product.color.toLowerCase()} aria-hidden="true" />{product.color}</span></div></fieldset>}
            {(product.size || product.sizeTier || product.dimensions) && <fieldset className="product-option-group is-size-option"><legend>{t("static.product.size", "Size")}<span>{product.size ?? [product.sizeTier, product.dimensions].filter(Boolean).join(" · ")}</span><Link className="product-size-guide-link" href="/size-guide">{sizeGuideLabel}</Link></legend><div className="product-option-values"><span className="product-option-current">{product.size ?? [product.sizeTier, product.dimensions].filter(Boolean).join(" · ")}</span></div></fieldset>}
          </div>}
        <p className="product-maker-attribution"><span>{t("product.first_screen.maker", "Maker")}</span>{product.makerSlug ? <Link className="product-maker-link" href={`/makers/${encodeURIComponent(product.makerSlug)}`}>{makerName}<span aria-hidden="true">→</span></Link> : <strong>{makerName}</strong>}</p>
        <dl className="product-first-screen-facts">{firstScreenFacts.map((fact) => <div key={fact.key}><dt>{fact.label}</dt><dd>{fact.value ?? missingFact}</dd></div>)}</dl>
        <p className="product-short-description">{productDescription}</p>
        {!storefrontFeatures.productReservations && <p className={`product-destination-status is-${shippingStatus}`}>{shippingStatusLabel}</p>}
        {previewOnly && <p className="product-variant-preview-note" role="status">{t("static.product.variant_preview", "Sample variant preview only — this color option is not available to purchase.")}</p>}
  {product.dispatchTime && !storefrontFeatures.productReservations && <p className="product-dispatch">↗ {product.dispatchTime}</p>}
  {storefrontFeatures.commerce && <div className="product-quantity"><span>{t("product.quantity", "Quantity")}</span><div><button type="button" aria-label={t("product.quantity_decrease", "Decrease quantity")} disabled={quantity <= 1} onClick={() => setQuantity((amount) => Math.max(1, amount - 1))}>−</button><span>{quantity}</span><button type="button" aria-label={t("product.quantity_increase", "Increase quantity")} disabled={quantity >= 99} onClick={() => setQuantity((amount) => Math.min(99, amount + 1))}>＋</button></div></div>}
  {storefrontFeatures.productReservations
    ? shippingStatus === "deliverable"
      ? product.reservationsOpen
  ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-reservation" onClick={(event) => scrollToProductSection(event, "product-reservation")}>{t("product.action.reserve_spot", "Reserve a spot")} <span aria-hidden="true">→</span></a>
        : <p className="product-shipping-note">{t("product.reservation.closed", "Reservations are closed for this product.")}</p>
      : <a className="shop-button product-add-button product-waitlist-cta" href="#product-interest" onClick={(event) => scrollToProductSection(event, "product-interest")}>{t("product.action.register_interest", "Register interest")} <span aria-hidden="true">→</span></a>
    : shippingStatus !== "deliverable"
      ? product.reservationsOpen
        ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-interest" onClick={(event) => scrollToProductSection(event, "product-interest")}>{t("product.action.register_interest", "Register interest")} <span aria-hidden="true">→</span></a>
        : <p className="product-shipping-note">{t("product.shipping.checkout_blocked", "Checkout is unavailable until shipping is confirmed for your country.")}</p>
    : waitlistEligible
      ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-waitlist" onClick={(event) => scrollToProductSection(event, "product-waitlist")}>{t("product.action.join_waitlist", "Join waitlist")} <span aria-hidden="true">→</span></a>
      : storefrontFeatures.commerce && <div className="product-purchase-actions"><button className="shop-button product-add-button" type="button" onClick={addToCart} disabled={previewOnly}>{t("product.action.add_to_cart", "Add to cart")} <span>· {formatPrice(price, currency)}</span></button><button className="product-buy-now-button" type="button" onClick={buyNow} disabled={previewOnly}>{t("product.action.buy_now", "Buy now")} <span aria-hidden="true">→</span></button></div>}
  {!storefrontFeatures.productReservations && (waitlistEligible || storefrontFeatures.commerce) && <p className="product-shipping-note">{waitlistEligible ? t("product.waitlist_note", "Join the waitlist and we’ll email you when this plush is available.") : t("product.shipping_note", "Shipping and taxes calculated at checkout.")}</p>}
        <div className="product-trust"><span>♡ {t("product.trust.curated", "Thoughtfully selected")}</span><span>✦ {t("product.trust.ready", "Ready to be loved")}</span></div>
      </div>
      {storefrontFeatures.productReservations && <div className="mobile-sticky-purchase mobile-sticky-purchase--reservation"><Link href="/" className="product-home-shortcut" aria-label={t("static.product.home", "Home")}><span aria-hidden="true">⌂</span><small>{t("static.product.home", "Home")}</small></Link>{shippingStatus !== "deliverable" ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-interest" onClick={(event) => scrollToProductSection(event, "product-interest")}>{t("product.action.register_interest", "Register interest")} <span aria-hidden="true">→</span></a> : product.reservationsOpen ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-reservation" onClick={(event) => scrollToProductSection(event, "product-reservation")}>{t("product.action.reserve_spot", "Reserve a spot")} <span aria-hidden="true">→</span></a> : <button className="shop-button product-add-button product-waitlist-cta" type="button" disabled aria-label={t("product.reservation.closed", "Reservations are closed for this product.")}>{t("product.action.reserve_spot", "Reserve a spot")}</button>}</div>}
      {storefrontFeatures.commerce && !storefrontFeatures.productReservations && <div className="mobile-sticky-purchase"><Link href="/" className="product-home-shortcut" aria-label={t("static.product.home", "Home")}><span aria-hidden="true">⌂</span><small>{t("static.product.home", "Home")}</small></Link>{shippingStatus !== "deliverable" ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-interest" onClick={(event) => scrollToProductSection(event, "product-interest")}>{t("product.action.register_interest", "Register interest")} <span aria-hidden="true">→</span></a> : waitlistEligible ? <a className="shop-button product-add-button product-waitlist-cta" href="#product-waitlist" onClick={(event) => scrollToProductSection(event, "product-waitlist")}>{t("product.action.join_waitlist", "Join waitlist")} <span aria-hidden="true">→</span></a> : <button className="shop-button product-add-button" type="button" onClick={addToCart} disabled={previewOnly}>{t("product.action.add_to_cart", "Add to cart")} <span>· {formatPrice(price, currency)}</span></button>}</div>}
      <div className="product-details-accordion">
        <details><summary>{t("product.details.title", "Product details")}</summary><div><p>{productDescription}</p><dl><div><dt>{t("product.details.sku", "SKU")}</dt><dd>{sku}</dd></div><div><dt>{t("product.details.brand", "Brand")}</dt><dd>{product.supplierName}</dd></div><div><dt>{t("product.details.collection", "Collection")}</dt><dd>{t(`product.categories.${product.categoryName.toLowerCase().replaceAll(" ", "_")}`, product.categoryName)}</dd></div>{product.productType && <div><dt>{t("product.details.type", "Type")}</dt><dd>{product.productType}</dd></div>}{product.sizeTier && <div><dt>{t("product.details.size_tier", "Size tier")}</dt><dd>{t(`shop.size.${product.sizeTier.toLowerCase()}`, product.sizeTier)}</dd></div>}{product.size && <div><dt>{t("product.options.size", "Size")}</dt><dd>{product.size}</dd></div>}{product.dimensions && <div><dt>{t("product.details.dimensions", "Dimensions")}</dt><dd>{product.dimensions}</dd></div>}{!hideOpenReservationStatus && <div><dt>{t("product.details.availability", "Availability")}</dt><dd>{statusLabel}</dd></div>}{product.dispatchTime && !storefrontFeatures.productReservations && <div><dt>{t("product.details.dispatch", "Dispatch estimate")}</dt><dd>{product.dispatchTime}</dd></div>}</dl></div></details>
        <details><summary>{t("product.details.care_title", "Materials & care")}</summary>{product.materials && <p><strong>{t("product.details.materials", "Materials")}: </strong>{product.materials}</p>}<p>{t("product.details.care_body", "Check the care label before washing. Keep dry and spot-clean gently when needed.")}</p></details>
        {storefrontFeatures.commerce && <details><summary>{t("product.details.delivery_title", "Delivery & checkout")}</summary><p>{product.dispatchTime ? `${t("product.details.dispatch_prefix", "Estimated dispatch:")} ${product.dispatchTime}. ` : t("product.details.dispatch_confirm", "Dispatch timing will be confirmed at checkout. ")}{t("product.details.delivery_body", "Shipping options and applicable taxes are calculated for your destination during checkout.")}</p></details>}
      </div>
    </>
  );
}

function formatDeliveryMonth(value: string | null | undefined, language: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

function colorFill(value: string): string {
  const colors: Record<string, string> = {
    cream: "#f0e5ce", white: "#fffdf7", pink: "#e9adbd", rose: "#dba3a0",
    mint: "#99b4a1", green: "#99b4a1", blue: "#93adca", grey: "#92918e",
    gray: "#92918e", yellow: "#e7c96b", charcoal: "#45413f", black: "#34302e",
    orange: "#df956d", caramel: "#bb805b", taupe: "#a68e7e",
  };
  const parts = value.toLowerCase().split(/\s+and\s+|\s*\/\s*/).map((part) =>
    colors[part.trim()] ?? Object.entries(colors).find(([name]) => part.includes(name))?.[1] ?? "#d7d0c3",
  );
  return parts.length > 1
    ? `linear-gradient(135deg, ${parts[0]} 0 50%, ${parts[1]} 50% 100%)`
    : parts[0];
}

function ShareIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="m8.7 10.6 6.6-4.1M8.7 13.4l6.6 4.1" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>;
}
