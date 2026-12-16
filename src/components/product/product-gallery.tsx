"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocalization } from "@/components/layout/localization-provider";
import { saveWishlist, useWishlistHandles } from "@/lib/wishlist";
import { transparentDemoCatalogImage } from "@/lib/product-detail-images";

export type ProductGalleryImage = { src: string; alt: string };

export function ProductGallery({ title, images, productSlug }: { title: string; images: ProductGalleryImage[]; productSlug: string }) {
  const { t } = useLocalization();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [variantImages, setVariantImages] = useState<ProductGalleryImage[] | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const savedHandles = useWishlistHandles();
  const saved = savedHandles.includes(productSlug);
  const media = useMemo(
    () => (variantImages ?? images).map(transparentDemoCatalogImage),
    [images, variantImages],
  );
  const mediaLength = media.length;
  const current = media[active];

  function toggleWishlist() {
    saveWishlist(saved ? savedHandles.filter((slug) => slug !== productSlug) : [productSlug, ...savedHandles]);
  }

  useEffect(() => {
    const onVariantChange = (event: Event) => {
      const detail = (event as CustomEvent<{ images?: ProductGalleryImage[] }>).detail;
      if (!detail?.images?.length) return;
      setVariantImages(detail.images);
      setActive(0);
      trackRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    };
    window.addEventListener("ponyo:product-variant-change", onVariantChange);
    return () => window.removeEventListener("ponyo:product-variant-change", onVariantChange);
  }, []);

  function openAt(index: number) {
    setActive(index);
    setZoomOpen(true);
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }

  function selectImage(index: number) {
    setActive(index);
    trackRef.current?.scrollTo({ left: index * trackRef.current.clientWidth, behavior: "smooth" });
  }

  const move = useCallback((direction: number) => {
    setActive((index) => (index + direction + mediaLength) % mediaLength);
  }, [mediaLength]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
    };
    dialog.addEventListener("keydown", onKey);
    return () => dialog.removeEventListener("keydown", onKey);
  }, [mediaLength, move]);

  return <>
    <div className="product-gallery">
      <div className="product-gallery-stage">
        <div ref={trackRef} className="product-gallery-track" role="region" aria-label={t("static.product.gallery.photos", "{{title}} photos", { title })} onScroll={(event) => {
          const element = event.currentTarget;
          const index = Math.round(element.scrollLeft / Math.max(1, element.clientWidth));
          setActive(Math.min(index, media.length - 1));
        }}>
          {media.map((image, index) => <div className={`product-gallery-slide${image.src.includes("/supplier-edited/") ? " is-transparent-cutout" : ""}`} key={`${image.src}-${index}`}><button type="button" className="product-gallery-zoom" aria-label={t("static.product.gallery.show", "Show image {{number}}", { number: index + 1 })} onClick={() => openAt(index)}><Image src={image.src} alt={image.alt || title} fill priority={index === 0} unoptimized={image.src.startsWith("http")} sizes="(min-width: 1280px) 480px, (min-width: 1024px) 440px, (min-width: 768px) 42vw, calc(100vw - 34px)" /></button></div>)}
        </div>
        <span className="product-gallery-count" aria-live="polite">{active + 1} / {media.length}</span>
        <button type="button" className={`product-gallery-wishlist${saved ? " is-saved" : ""}`} aria-label={saved ? t("product.action.remove_saved", "Remove from wishlist") : t("product.action.save", "Save to wishlist")} aria-pressed={saved} onClick={toggleWishlist}>{saved ? "♥" : "♡"}</button>
      </div>
      {media.length > 1 && <div className="product-gallery-thumbnails" role="group" aria-label={t("static.product.gallery.choose", "Choose product image")}>{media.map((image, index) => <button key={`${image.src}-thumb`} type="button" aria-label={t("static.product.gallery.show", "Show image {{number}}", { number: index + 1 })} aria-pressed={active === index} onClick={() => selectImage(index)}><Image src={image.src} alt="" width={64} height={64} unoptimized={image.src.startsWith("http")} /></button>)}</div>}
      <p className="product-image-caption"><span>♡</span> {t("static.product.gallery.caption", "A new forever friend")}</p>
    </div>
    <dialog ref={dialogRef} className="product-zoom-dialog" aria-label={t("static.product.gallery.viewer", "{{title}} image viewer", { title })} onClose={() => setZoomOpen(false)} onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current?.close(); }}>
      <div className="product-zoom-viewer">
        <button className="product-zoom-close" type="button" aria-label={t("static.product.gallery.close", "Close image")} onClick={() => dialogRef.current?.close()}>×</button>
        {zoomOpen && current && <Image src={current.src} alt={current.alt || title} fill unoptimized={current.src.startsWith("http")} sizes="100vw" priority />}
        {media.length > 1 && <><button className="product-zoom-prev" type="button" aria-label={t("static.product.gallery.previous", "Previous image")} onClick={() => move(-1)}>‹</button><button className="product-zoom-next" type="button" aria-label={t("static.product.gallery.next", "Next image")} onClick={() => move(1)}>›</button><span className="product-zoom-count">{active + 1} / {media.length}</span></>}
      </div>
    </dialog>
  </>;
}
