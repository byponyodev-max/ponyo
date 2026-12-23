"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocalization } from "@/components/layout/localization-provider";
import { regionName } from "@/lib/localization-options";
import { getProductShippingStatus } from "@/lib/product-shipping";
import {
  getProductOptionKind,
  getVariantOptionValue,
  groupProductVariantOptions,
  productColorFill,
  productOptionValuesMatch,
  productVariantHasOption,
  visibleProductOptionGroups,
} from "@/lib/product-variant-options";
import { storefrontFeatures } from "@/lib/storefront-features";
import type { CartItem } from "@/lib/cart";
import type { Product } from "@/types/product";

export function ProductPurchasePanel({ product }: { product: Product }) {
  const router = useRouter();
  const { country, formatPrice, language, t } = useLocalization();
  const productName = t(`product.names.${product.slug}`, product.name);
  const productDescription = t(`product.descriptions.${product.slug}`, product.description);
  const missingFact = t("product.first_screen.not_provided", "Not provided");
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState(product.variantId ?? product.variants?.[0]?.id ?? "");
  const [shareMessage, setShareMessage] = useState("");
  const selectedVariant = product.variants?.find((variant) => variant.id === selectedVariantId) ?? product.variants?.[0];
  const selectedVariantHasFacts = selectedVariant && (
    selectedVariant.dimensions !== undefined
    || selectedVariant.weightGrams !== undefined
    || selectedVariant.editionCount !== undefined
    || selectedVariant.estimatedDeliveryDate !== undefined
  );
  const dimensions = selectedVariantHasFacts ? selectedVariant.dimensions : product.dimensions;
  const weightGrams = selectedVariantHasFacts ? selectedVariant.weightGrams : product.weightGrams;
  const editionCount = selectedVariantHasFacts ? selectedVariant.editionCount : product.editionCount;
  const estimatedDeliveryDate = selectedVariantHasFacts
    ? selectedVariant.estimatedDeliveryDate
    : product.estimatedDeliveryDate;
  const makerName = product.makerName?.trim() || product.supplierName.trim() || missingFact;
  const sizeInCm = [dimensions, selectedVariantHasFacts ? null : product.size]
    .find((value) => value?.trim() && /\d/.test(value))?.trim() ?? null;
  const deliveryMonth = formatDeliveryMonth(estimatedDeliveryDate, language);
  const firstScreenFacts = [
    { key: "size_cm", label: t("product.first_screen.size_cm", "Size (cm)"), value: sizeInCm },
    {
      key: "weight",
      label: t("product.first_screen.weight", "Weight"),
      value: weightGrams != null && weightGrams >= 0
        ? `${new Intl.NumberFormat(language).format(weightGrams)} g`
        : null,
    },
    { key: "delivery_month", label: t("product.first_screen.delivery_month", "Delivery month"), value: deliveryMonth },
    {
      key: "number_made",
      label: t("product.first_screen.number_made", "Number made"),
      value: editionCount != null && editionCount >= 0
        ? new Intl.NumberFormat(language).format(editionCount)
        : null,
    },
  ];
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
  const optionGroups = groupProductVariantOptions(product.variants ?? []);
  if (!optionGroups.some(([name]) => getProductOptionKind(name) === "color") && product.color) optionGroups.unshift(["Color", [product.color]]);
  const displaySize = product.size ?? [product.sizeTier, product.dimensions].filter(Boolean).join(" · ");
  if (!optionGroups.some(([name]) => getProductOptionKind(name) === "size") && displaySize) optionGroups.push(["Size", [displaySize]]);
  const visibleOptionGroups = visibleProductOptionGroups(optionGroups);
  const productHasVariantOption = (name: string, value: string) =>
    product.variants?.some((variant) => productVariantHasOption(variant.options, name, value)) ?? false;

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

  function buyNow() {
    if (!storefrontFeatures.commerce || waitlistEligible || previewOnly || shippingStatus !== "deliverable" || product.reservationsOpen) return;
    const item = makeCartItem();
    try {
      window.sessionStorage.setItem("ponyo:buy-now-item", JSON.stringify(item));
    } catch {
      // The cart remains usable if session storage is disabled.
    }
    router.push("/checkout?buyNow=1");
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
    const options = Object.fromEntries(optionGroups.map(([name]) => [
      name,
      name === optionName ? value : getVariantOptionValue(selectedVariant?.options, name),
    ]));
    const match = product.variants?.find((variant) => Object.entries(options).every(([name, selected]) => {
      if (!selected) return true;
      const candidate = getVariantOptionValue(variant.options, name);
      return candidate !== undefined && productOptionValuesMatch(name, candidate, selected);
    }));
    if (match) {
      setSelectedVariantId(match.id);
      if (match.galleryImages?.length) {
        window.dispatchEvent(new CustomEvent("ponyo:product-variant-change", { detail: { images: match.galleryImages } }));
      }
    }
  }

  const waitingStatuses = ["Coming Soon", "Waitlist", "Unavailable"];
  const waitlistEligible = availability === "unavailable" || waitingStatuses.includes(product.availabilityStatus ?? "");
  const hideReserveRequestStatus = storefrontFeatures.productReservations && shippingStatus !== "deliverable";
  const statusLabel = storefrontFeatures.productReservations
    ? product.reservationsOpen
        ? t("product.status.reservation_open", "Reservation open")
        : waitlistEligible
          ? product.availabilityStatus === "Coming Soon"
            ? t("product.status.coming_soon", "Coming soon")
            : product.availabilityStatus === "Waitlist"
              ? t("product.status.waitlist", "Join waitlist")
              : t("product.status.unavailable", "Currently unavailable")
          : t("product.status.available", "Available to order")
    : product.availabilityStatus === "Coming Soon"
    ? t("product.status.coming_soon", "Coming soon")
    : product.availabilityStatus === "Waitlist"
      ? t("product.status.waitlist", "Join waitlist")
      : waitlistEligible
        ? t("product.status.unavailable", "Currently unavailable")
        : t("product.status.available", "Available to order");
  const previewOnly = Boolean(selectedVariant?.previewOnly);
  const hideOpenReservationStatus = storefrontFeatures.productReservations && shippingStatus === "deliverable" && product.reservationsOpen;
  const readyForPreorder = shippingStatus === "deliverable" && !waitlistEligible && !product.reservationsOpen;
  const reservePanelAvailable = shippingStatus !== "deliverable" || waitlistEligible || product.reservationsOpen;
  const reserveTarget = "product-reserve";

  function openReservePanel() {
    if (!reservePanelAvailable) return;
    window.history.replaceState(null, "", `#${reserveTarget}`);
    window.dispatchEvent(new Event("ponyo:open-product-reserve"));
  }

  return (
    <>
      <div className="product-purchase-panel">
        {!hideOpenReservationStatus && !hideReserveRequestStatus && <div className="product-status-badges"><p className={`product-availability${waitlistEligible ? " is-muted" : ""}`}><span />{statusLabel}</p></div>}
        <div className="product-title-row"><div><h1>{productName}</h1></div><div className="product-heading-actions"><button className="product-share-button" type="button" onClick={() => void shareProduct()} aria-label={t("product.action.share", "Share this plush")}><ShareIcon /></button></div></div>
        <p className="product-maker-attribution"><span>{t("product.first_screen.maker", "Maker")}</span>{product.makerSlug ? <Link className="product-maker-link" href={`/makers/${encodeURIComponent(product.makerSlug)}`}>{makerName}<span aria-hidden="true">→</span></Link> : <strong>{makerName}</strong>}</p>
        {shareMessage && <p className="product-share-message" role="status">{shareMessage}</p>}
        <p className="product-detail-price">{formatPrice(price, currency)}{compareAtAmount && <del>{formatPrice(compareAtAmount, currency)}</del>}</p>
        {visibleOptionGroups.length > 0 && <div className="product-option-fields">
            {visibleOptionGroups.map(([name, values]) => {
              const optionKind = getProductOptionKind(name);
              const selectedValue = getVariantOptionValue(selectedVariant?.options, name);
              const displayedValue = values.find((value) =>
                selectedValue !== undefined && productOptionValuesMatch(name, value, selectedValue),
              ) ?? selectedValue ?? values[0];
              return <fieldset className={`product-option-group${optionKind === "color" ? " is-color-option" : optionKind === "size" ? " is-size-option" : ""}`} key={name}>
                <legend>
                  {optionKind === "color" ? t("product.options.color", "Color") : optionKind === "size" ? t("product.options.size", "Size") : name}
                  <span>{displayedValue}</span>
                </legend>
                <div className="product-option-values">{values.map((value) => {
                  const isSelected = selectedValue !== undefined && productOptionValuesMatch(name, selectedValue, value);
                  const hasVariant = productHasVariantOption(name, value);
                  const unavailable = hasVariant && !product.variants?.some((variant) =>
                    (variant.availability !== "unavailable" || storefrontFeatures.productReservations && product.reservationsOpen)
                    && productVariantHasOption(variant.options, name, value),
                  );
                  const color = optionKind === "color" ? productColorFill(value) : undefined;
                  const colorStyle = color ? { "--option-color": color } as CSSProperties : undefined;
                  return <button key={value} type="button" style={colorStyle} className={`${isSelected || (!hasVariant && values.length === 1) ? "is-selected" : ""}${unavailable ? " is-unavailable" : ""}`} aria-pressed={isSelected || (!hasVariant && values.length === 1)} disabled={unavailable || !hasVariant && values.length === 1} onClick={() => selectOption(name, value)}>{color && <span className="product-color-swatch" style={{ background: color }} aria-hidden="true" data-color={value.toLowerCase()} />}{value}</button>;
                })}</div>
              </fieldset>;
            })}
          </div>}
        <div className="product-first-screen-facts-wrap">
          <span className="product-first-screen-reader" aria-hidden="true">
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet="/images/ponyo-animation/details/reading-book-still.png" />
              <Image src="/images/ponyo-animation/details/reading-book.gif" alt="" width={38} height={34} unoptimized />
            </picture>
          </span>
          <dl className="product-first-screen-facts">{firstScreenFacts.map((fact) => <div key={fact.key}><dt>{fact.label}</dt><dd title={fact.key === "size_cm" ? fact.value ?? undefined : undefined}>{fact.key === "size_cm" && fact.value ? formatCompactDimensions(fact.value) : fact.value ?? missingFact}</dd></div>)}</dl>
        </div>
        <p className="product-short-description">{productDescription}</p>
        {!storefrontFeatures.productReservations && <p className={`product-destination-status is-${shippingStatus}`}>{shippingStatusLabel}</p>}
        {previewOnly && <p className="product-variant-preview-note" role="status">{t("static.product.variant_preview", "Sample variant preview only — this color option is not available to purchase.")}</p>}
  {product.dispatchTime && !storefrontFeatures.productReservations && <p className="product-dispatch">↗ {product.dispatchTime}</p>}
  {storefrontFeatures.commerce && <div className="product-quantity"><span>{t("product.quantity", "Quantity")}</span><div><button type="button" aria-label={t("product.quantity_decrease", "Decrease quantity")} disabled={quantity <= 1} onClick={() => setQuantity((amount) => Math.max(1, amount - 1))}>−</button><span>{quantity}</span><button type="button" aria-label={t("product.quantity_increase", "Increase quantity")} disabled={quantity >= 99} onClick={() => setQuantity((amount) => Math.min(99, amount + 1))}>＋</button></div></div>}
  {!storefrontFeatures.productReservations && (waitlistEligible || storefrontFeatures.commerce) && <p className="product-shipping-note">{waitlistEligible ? t("product.waitlist_note", "Join the waitlist and we’ll email you when this plush is available.") : t("product.shipping_note", "Shipping and taxes calculated at checkout.")}</p>}
        <div className="product-trust"><span>♡ {t("product.trust.curated", "Thoughtfully selected")}</span><span>✦ {t("product.trust.ready", "Ready to be loved")}</span></div>
      </div>
      <div className="product-sticky-action">
        <div>
          <button className="product-sticky-action-button" type="button" onClick={readyForPreorder ? buyNow : openReservePanel} disabled={readyForPreorder ? !storefrontFeatures.commerce || previewOnly : !reservePanelAvailable}>
            {readyForPreorder ? t("product.action.preorder", "Pre-order") : t("product.action.reserve_spot", "Reserve")}
            {readyForPreorder && <span> · {formatPrice(price, currency)}</span>}
          </button>
          {readyForPreorder && !storefrontFeatures.commerce && <small role="status">{t("checkout.error_not_configured", "Paid preorder checkout is currently unavailable.")}</small>}
          {readyForPreorder && deliveryMonth && <small>{t("product.first_screen.delivery_month", "Delivery month")}: {deliveryMonth}</small>}
          {!readyForPreorder && !reservePanelAvailable && <small role="status">{t("product.reservation.closed", "Reservations are closed for this product.")}</small>}
        </div>
      </div>
    </>
  );
}

function formatDeliveryMonth(value: string | null | undefined, language: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatCompactDimensions(value: string): string {
  const measurements = value.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return measurements.length >= 2 ? measurements.slice(0, 3).join("×") : value;
}

function ShareIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="m8.7 10.6 6.6-4.1M8.7 13.4l6.6 4.1" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>;
}
