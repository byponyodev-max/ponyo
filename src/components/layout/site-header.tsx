"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AccountDrawer } from "@/components/account/account-drawer";
import { saveCart, useCartItems } from "@/lib/cart";
import { StoreSearch } from "@/components/layout/store-search";
import { LocalizationPicker } from "@/components/layout/localization-picker";
import { useLocalization } from "@/components/layout/localization-provider";
import { useCustomerSession } from "@/components/layout/customer-session-provider";
import { storefrontFeatures } from "@/lib/storefront-features";
import {
  getProductCategorySlug,
  PRODUCT_CATEGORY_DEFINITIONS,
  productCategoryTranslationKey,
} from "@/lib/product-categories";
import { animalFilters, matchesAnimal } from "@/lib/product-animals";
import type { Product } from "@/types/product";

const productCategoryLinks = PRODUCT_CATEGORY_DEFINITIONS
  .map(({ slug, name }) => ({
    title: name,
    key: productCategoryTranslationKey(slug),
    href: `/collections/${slug}`,
  }));

const discoveryLinks = [
  {
    title: "Discover",
    key: "home.header.discover",
    href: "/",
  },
  {
    title: "Shop All",
    key: "home.header.menu_shop_all_title",
    href: "/collections/all",
  },
];

const newArrivalsLink = {
  title: "New Arrivals",
  key: "home.footer.new",
  href: "/collections/new-arrivals",
};

const collectionsIndexLink = {
  title: "Categories",
  key: "tabbar.categories",
  href: "/collections",
};

type MenuLinkData = {
  title: string;
  key: string;
  href: string;
  image?: string;
};
type MenuTranslate = (key: string, fallback: string) => string;
type MenuPriceFormatter = (amount: number, sourceCurrency?: string) => string;
type DesktopNavigationItem = {
  id: string;
  item: MenuLinkData;
  submenu?: MenuLinkData[];
  personalized?: boolean;
  featuredCategory?: "all" | "plush" | "cross";
};

const animalBrowseLinks: MenuLinkData[] = animalFilters.slice(1).flatMap(({ name, key, slug, image }) => (
  image ? [{ title: name, key, href: `/collections/all?animal=${slug}`, image }] : []
));
const animalTags = animalFilters.slice(1).flatMap(({ tags }) => tags);

function getSoftAccessoryKind(product: Product) {
  const searchable = [
    product.productType,
    product.name,
    product.description,
    ...(product.tags ?? []),
  ].join(" ").toLowerCase();
  if (/cushion|pillow|クッション|まくら|枕|쿠션|베개/.test(searchable)) return "cushion";
  if (/blanket|throw|ブランケット|毛布|담요/.test(searchable)) return "blanket";
  if (/plush|pouf|ottoman|bean bag|floor seat|sofa|seating|seat|소파|ソファ/.test(searchable)) return "soft-seating";
  if (/rug|carpet|ラグ|러그/.test(searchable)) return "rug";
  return null;
}

function getAccessoryPreviewProducts(products: Product[]) {
  const homeProducts = products.filter((product) => getProductCategorySlug(product) === "home");
  const selected: Product[] = [];
  for (const kind of ["cushion", "blanket", "soft-seating"] as const) {
    const product = homeProducts.find((candidate) => getSoftAccessoryKind(candidate) === kind);
    if (product) selected.push(product);
  }
  const selectedIds = new Set(selected.map((product) => product.id));
  const remainingSoftProducts = homeProducts.filter((product) => {
    const kind = getSoftAccessoryKind(product);
    return kind !== null && kind !== "rug" && !selectedIds.has(product.id);
  });
  const oneSoftRug = homeProducts.find((product) => getSoftAccessoryKind(product) === "rug");
  const remainingProducts = homeProducts.filter((product) => (
    getSoftAccessoryKind(product) === null && !selectedIds.has(product.id)
  ));
  return [
    ...selected,
    ...remainingSoftProducts,
    ...(oneSoftRug ? [oneSoftRug] : []),
    ...remainingProducts,
  ].slice(0, 3);
}

const accessoryLinks: MenuLinkData[] = [
  { title: "Cushions", key: "shop.category.cushions", href: "/collections/all?category=home&type=Character%20Cushion" },
  { title: "Throw Blankets", key: "home.header.accessory_blankets", href: "/collections/all?category=home&type=Throw%20Blanket" },
  { title: "Beds", key: "shop.category.beds", href: "/collections/all?category=home&type=Beds" },
  { title: "Seating", key: "shop.category.seating", href: "/collections/all?category=home&type=Seating" },
  { title: "Rugs", key: "home.header.accessory_rugs", href: "/collections/all?category=home&type=Rug" },
  { title: "Wall Hangings", key: "home.header.accessory_wall_hangings", href: "/collections/all?category=home&type=Wall%20Hanging" },
  { title: "Home Decor", key: "home.header.accessory_home_decor", href: "/collections/all?category=home&type=Home%20Decor" },
];

const desktopNavigationItems: DesktopNavigationItem[] = [
  {
    id: "explore-all",
    item: { title: "Explore All", key: "home.header.menu_shop_all_title", href: "/collections/all" },
    featuredCategory: "all",
    submenu: productCategoryLinks,
  },
  { id: "new-arrivals", item: { ...newArrivalsLink, title: "New" } },
  {
    id: "animals",
    item: { title: "Animals", key: "home.header.desktop_animals", href: "/collections/plush" },
    featuredCategory: "plush",
    submenu: animalBrowseLinks,
  },
  {
    id: "accessories",
    item: { title: "Accessories", key: "home.header.desktop_accessories", href: "/collections/all" },
    featuredCategory: "cross",
    submenu: accessoryLinks,
  },
  {
    id: "personalized",
    item: { title: "Personalized", key: "home.header.desktop_personalized", href: "/collections/all?view=wishlist" },
    personalized: true,
  },
  { id: "newsletter", item: { title: "Newsletter", key: "home.header.desktop_newsletter", href: "/rare-alerts" } },
];

const desktopMenuArtwork: Partial<Record<string, { src: string; variant: "plush" | "giant" | "home" }>> = {
  "explore-all": { src: "/images/ponyo-animation/menu-giant-home.webp", variant: "giant" },
  animals: { src: "/images/ponyo-animation/menu-plush-hug.webp", variant: "plush" },
  accessories: { src: "/images/ponyo-animation/menu-cushion-sleep.webp", variant: "home" },
};

function MenuNavLink({ item, onNavigate, current, t }: {
  item: MenuLinkData;
  onNavigate: () => void;
  current: boolean;
  t: MenuTranslate;
}) {
  return (
    <Link href={item.href} aria-current={current ? "page" : undefined} onClick={onNavigate}>
      <strong>{t(item.key, item.title)}</strong>
      <span className="menu-navigation-arrow" aria-hidden="true">›</span>
    </Link>
  );
}

function DesktopMenuProductPreview({
  product,
  t,
  formatPrice,
  onNavigate,
}: {
  product: Product;
  t: MenuTranslate;
  formatPrice: MenuPriceFormatter;
  onNavigate: () => void;
}) {
  const name = t(`product.names.${product.slug}`, product.name);
  const maker = product.makerName?.trim() || product.supplierName;
  const price = formatPrice(product.priceAmount, product.currency);

  return (
    <Link
      className="desktop-site-mega-product"
      href={`/products/${product.id}#product-gallery-top`}
      aria-label={[name, maker, price].filter(Boolean).join(", ")}
      onClick={onNavigate}
    >
      <span className="desktop-site-mega-product-image">
        <Image src={product.image} alt="" fill sizes="(min-width: 1440px) 18vw, (min-width: 1024px) 22vw, 100vw" />
      </span>
      <strong>{name}</strong>
      {maker && <span className="desktop-site-mega-product-maker">{maker}</span>}
      <span className="desktop-site-mega-product-price">{price}</span>
    </Link>
  );
}

function DesktopSiteNavigation({
  pathname,
  t,
  language,
  formatPrice,
  wishlistCount,
  itemCount,
  onOpenAccount,
  onOpenCart,
}: {
  pathname: string;
  t: MenuTranslate;
  language: string;
  formatPrice: MenuPriceFormatter;
  wishlistCount: number;
  itemCount: number;
  onOpenAccount: () => void;
  onOpenCart: () => void;
}) {
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [previewProducts, setPreviewProducts] = useState<Product[]>([]);
  const [previewLanguage, setPreviewLanguage] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const previewCache = useRef(new Map<string, Product[]>());
  const navigationRef = useRef<HTMLElement>(null);
  const suppressFocusOpen = useRef(false);
  const shouldLoadPreviews = activeGroup === "explore-all" || activeGroup === "animals" || activeGroup === "accessories";

  useEffect(() => {
    if (!shouldLoadPreviews) return;

    const cachedProducts = previewCache.current.get(language);
    if (cachedProducts) {
      setPreviewProducts(cachedProducts);
      setPreviewLanguage(language);
      setPreviewLoading(false);
      setPreviewError(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    const params = new URLSearchParams({ locale: language, limit: "100" });
    setPreviewLanguage(language);
    setPreviewLoading(true);
    setPreviewError(false);
    void (async () => {
      try {
        const response = await fetch(`/api/products?${params.toString()}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Mega menu product request failed with status ${response.status}.`);
        const payload = await response.json() as { data?: Product[] };
        if (!Array.isArray(payload.data)) throw new Error("Mega menu product response did not contain a product list.");
        previewCache.current.set(language, payload.data);
        if (active) setPreviewProducts(payload.data);
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        console.error("Unable to load desktop menu product previews.", error);
        setPreviewProducts([]);
        setPreviewError(true);
      } finally {
        if (active) setPreviewLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeGroup, language, shouldLoadPreviews]);

  function isCurrent(href: string) {
    return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  }

  function renderSubmenuLink(submenuItem: MenuLinkData) {
    return (
      <Link
        href={submenuItem.href}
        key={submenuItem.href}
        aria-current={isCurrent(submenuItem.href) ? "page" : undefined}
        onClick={() => setActiveGroup(null)}
      >
        {submenuItem.image && (
          <span className="desktop-site-mega-link-image">
            <Image src={submenuItem.image} alt="" width={30} height={30} />
          </span>
        )}
        <span>{t(submenuItem.key, submenuItem.title)}</span>
      </Link>
    );
  }

  return (
    <nav
      ref={navigationRef}
      className="desktop-site-navigation"
      aria-label={t("static.navigation.main", "Main navigation")}
      onPointerLeave={() => setActiveGroup(null)}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setActiveGroup(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !activeGroup) return;
        const trigger = navigationRef.current?.querySelector<HTMLAnchorElement>(".desktop-site-nav-group.is-open .desktop-site-nav-trigger");
        if (trigger && event.target !== trigger) {
          suppressFocusOpen.current = true;
          trigger.focus();
        }
        setActiveGroup(null);
      }}
    >
      {desktopNavigationItems.map(({ id, item, submenu = [], personalized = false, featuredCategory }) => {
        const hasSubmenu = submenu.length > 0 || personalized;
        const isOpen = activeGroup === id && hasSubmenu;
        const submenuId = `desktop-site-submenu-${id}`;
        const matchingProducts = previewLanguage === language ? previewProducts : [];
        const categoryProducts = featuredCategory === "all"
          ? PRODUCT_CATEGORY_DEFINITIONS.flatMap(({ slug }) => {
            const product = matchingProducts.find((candidate) => getProductCategorySlug(candidate) === slug);
            return product ? [product] : [];
          })
          : featuredCategory === "cross"
            ? getAccessoryPreviewProducts(matchingProducts)
            : featuredCategory === "plush"
              ? matchingProducts.filter((product) => (
                ["plush", "giant"].includes(getProductCategorySlug(product)) && matchesAnimal(product, animalTags)
              )).slice(0, 3)
              : [];
        const artwork = desktopMenuArtwork[id];
        return (
          <div
            className={`desktop-site-nav-group${isOpen ? " is-open" : ""}${featuredCategory || personalized ? " desktop-site-nav-group--mega" : ""}`}
            key={id}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setActiveGroup(hasSubmenu ? id : null);
            }}
            onFocusCapture={() => {
              if (suppressFocusOpen.current) {
                suppressFocusOpen.current = false;
                return;
              }
              if (hasSubmenu) setActiveGroup(id);
            }}
          >
            <Link
              className="desktop-site-nav-trigger"
              href={item.href}
              aria-current={id !== "accessories" && isCurrent(item.href) ? "page" : undefined}
              aria-haspopup={hasSubmenu ? "true" : undefined}
              aria-expanded={hasSubmenu ? isOpen : undefined}
              aria-controls={hasSubmenu ? submenuId : undefined}
              onClick={() => setActiveGroup(null)}
            >
              <span>{t(item.key, item.title)}</span>
            </Link>
            {hasSubmenu && (
              <div
                className={`desktop-site-submenu${personalized ? " desktop-site-submenu--personalized" : ""}${featuredCategory || personalized ? " desktop-site-submenu--mega" : ""}${id === "animals" ? " desktop-site-submenu--animals" : ""}`}
                id={submenuId}
                aria-label={t(item.key, item.title)}
                aria-hidden={!isOpen}
                inert={!isOpen}
              >
                {featuredCategory && (
                  <div className="desktop-site-mega-ornament" aria-hidden="true">
                    <span className="desktop-site-mega-ornament-orbit" />
                    {artwork && (
                      <span className={`desktop-site-mega-ornament-art desktop-site-mega-ornament-art--${artwork.variant}`}>
                        <Image src={artwork.src} alt="" fill sizes="(min-width: 1280px) 230px, 18vw" className="desktop-site-mega-ornament-image" />
                      </span>
                    )}
                    <span className="desktop-site-mega-ornament-sparkle desktop-site-mega-ornament-sparkle--one">✦</span>
                    <span className="desktop-site-mega-ornament-sparkle desktop-site-mega-ornament-sparkle--two">✧</span>
                    <span className="desktop-site-mega-ornament-sparkle desktop-site-mega-ornament-sparkle--three">✦</span>
                  </div>
                )}
                {personalized && <MenuPreferences className="desktop-menu-preferences desktop-menu-preferences--personalized" />}
                {featuredCategory && (
                  <>
                    <section className={`desktop-site-mega-links${id === "animals" ? " desktop-site-mega-links--animals" : id === "accessories" ? " desktop-site-mega-links--accessories" : ""}`} aria-label={t("home.header.menu_categories_title", "Explore categories")}>
                      <h2>{t("home.header.menu_categories_title", "Explore categories")}</h2>
                      <div>{submenu.map(renderSubmenuLink)}</div>
                    </section>
                    <section className="desktop-site-mega-products" aria-label={t("home.header.menu_featured_title", "Ponyo picks")}>
                      <div className="desktop-site-mega-products-heading">
                        <h2>{t("home.header.menu_featured_title", "Ponyo picks")}</h2>
                        <Link href={item.href} onClick={() => setActiveGroup(null)}>
                          {t("home.header.menu_shop_all_title", "Shop all")}
                        </Link>
                      </div>
                      {previewLoading || previewLanguage !== language ? (
                        <div className="desktop-site-mega-products-grid" role="status" aria-label={t("home.header.menu_products_loading", "Loading product previews.")}>
                          {Array.from({ length: 3 }, (_, index) => (
                            <div className="desktop-site-mega-product-skeleton" key={index} aria-hidden="true">
                              <span />
                              <i />
                              <i />
                            </div>
                          ))}
                        </div>
                      ) : previewError ? (
                        <p className="desktop-site-mega-products-message" role="status">
                          {t("home.header.menu_products_unavailable", "Product previews are temporarily unavailable.")}
                        </p>
                      ) : categoryProducts.length ? (
                        <div className="desktop-site-mega-products-grid">
                          {categoryProducts.map((product) => (
                            <DesktopMenuProductPreview
                              key={product.id}
                              product={product}
                              t={t}
                              formatPrice={formatPrice}
                              onNavigate={() => setActiveGroup(null)}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="desktop-site-mega-products-message" role="status">
                          {t("home.header.menu_products_empty", "More cozy finds are on their way.")}
                        </p>
                      )}
                    </section>
                  </>
                )}
                {!featuredCategory && submenu.map((submenuItem) => (
                  <Link
                    href={submenuItem.href}
                    key={submenuItem.href}
                    aria-current={isCurrent(submenuItem.href) ? "page" : undefined}
                    onClick={() => setActiveGroup(null)}
                  >
                    {t(submenuItem.key, submenuItem.title)}
                  </Link>
                ))}
                {personalized && (
                  <div className="desktop-personalized-actions">
                    <Link className="desktop-personalized-wishlist" href="/collections/all?view=wishlist" onClick={() => setActiveGroup(null)}>
                      <HeartGlyph />
                      <span>{t("home.header.wishlist", "My Wishlist")}</span>
                      {wishlistCount > 0 && <b>{wishlistCount}</b>}
                    </Link>
                    {storefrontFeatures.customerAccounts && (
                      <button type="button" onClick={() => { setActiveGroup(null); onOpenAccount(); }}>
                        {t("home.header.profile", "My profile")}
                      </button>
                    )}
                    {storefrontFeatures.commerce && (
                      <button type="button" onClick={() => { setActiveGroup(null); onOpenCart(); }}>
                        {t("cart.title", "Your cart")}{itemCount > 0 && <b>{itemCount}</b>}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function JellyfishMark({ className = "" }: { className?: string }) {
  return <Image src="/ponyo-jellyfish.png" alt="" width={64} height={64} className={className} />;
}

function MenuPreferences({ className }: { className: string }) {
  const { t } = useLocalization();
  return (
    <section className={`menu-preferences ${className}`} aria-label={t("localization.preferences_heading", "Shopping preferences")}>
      <div className="menu-preferences-heading">
        <h2>{t("localization.preferences_heading", "Shopping preferences")}</h2>
      </div>
      <div className="menu-preferences-grid">
        <LocalizationPicker menuTab="destination" />
        <LocalizationPicker menuTab="language" />
        <LocalizationPicker menuTab="currency" />
      </div>
    </section>
  );
}

function BagGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 8a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>;
}
function TrashGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9 7V4.8h6V7m2.8 0-.8 13H7L6.2 7m3.3 3.2v6.2m4.9-6.2v6.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function CartDrawerImage({ src, alt }: { src: string; alt: string }) {
  const [imageSource, setImageSource] = useState(src);
  return <img src={imageSource} alt={alt} // eslint-disable-line @next/next/no-img-element
    onError={() => { if (imageSource !== "/images/plushies-home.png") setImageSource("/images/plushies-home.png"); }} />;
}
function HeartGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.8 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>;
}
function PersonGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M4.5 20c1.5-4 4-6 7.5-6s6 2 7.5 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>;
}
function CategoryGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c2.1 0 3.2 2.4 1.8 4.1L12 9.5l-1.8-2.2C8.8 5.6 9.9 3.2 12 3.2ZM20.8 12c0 2.1-2.4 3.2-4.1 1.8L14.5 12l2.2-1.8c1.7-1.4 4.1-.3 4.1 1.8ZM12 20.8c-2.1 0-3.2-2.4-1.8-4.1L12 14.5l1.8 2.2c1.4 1.7.3 4.1-1.8 4.1ZM3.2 12c0-2.1 2.4-3.2 4.1-1.8l2.2 1.8-2.2 1.8C5.6 15.2 3.2 14.1 3.2 12Z" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="#fffaf6"/></svg>;
}
function PonyoGlyph() {
  return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 29C12 17 21 8 32 8C43 8 52 17 52 29C52 33.4 48.4 37 44 37H20C15.6 37 12 33.4 12 29Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/><path d="M20 40c0 4-2 6-2 10M28 40c0 5 1 7 0 12M36 40c0 5-1 7 0 12M44 40c0 4 2 6 2 10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function useWishlistCount() {
  return useSyncExternalStore(
    (callback) => {
      window.addEventListener("storage", callback);
      window.addEventListener("ponyo:wishlist-updated", callback);
      document.addEventListener("ponyo:wishlist-change", callback);
      return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener("ponyo:wishlist-updated", callback);
        document.removeEventListener("ponyo:wishlist-change", callback);
      };
    },
    () => {
      try {
        const saved = JSON.parse(localStorage.getItem("ponyo:wishlist") ?? localStorage.getItem("ponyo-wishlist-v1") ?? "[]") as string[];
        return Array.isArray(saved) ? saved.length : 0;
      } catch { return 0; }
    },
    () => 0,
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { t, formatPrice, language } = useLocalization();
  const { customer } = useCustomerSession();
  const localCart = useCartItems();
  const cart = localCart;
  const menuDialog = useRef<HTMLDialogElement>(null);
  const cartDialog = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const wishlistCount = useWishlistCount();
  const [bagOpen, setBagOpen] = useState(false);
  const itemCount = cart.reduce((total, item) => total + item.qty, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.qty, 0);
  const announcement = t(
    "home.header.announcement_stage_zero",
    "A softer world is taking shape — welcome to Ponyo.",
  );
  const isHomepage = pathname === "/";
  const isTopPicksRoute = pathname.startsWith("/collections/premium");
  const isForYouRoute = pathname.startsWith("/collections/new-arrivals");
  const isAllRoute = pathname === "/collections/all";
  const isCategoryRoute = pathname === "/collections" || pathname === "/shop" || pathname.startsWith("/shop?") || (pathname.startsWith("/collections/") && !isTopPicksRoute && !isForYouRoute && !isAllRoute);

  useEffect(() => {
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previousScrollBehavior;
  }, [pathname]);

  useEffect(() => {
    const dialog = menuDialog.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  useEffect(() => {
    const dialog = cartDialog.current;
    if (!dialog) return;
    if (bagOpen && !dialog.open) dialog.showModal();
    if (!bagOpen && dialog.open) dialog.close();
  }, [bagOpen]);

  useEffect(() => {
    const handler = () => setBagOpen(true);
    window.addEventListener("ponyo:cart-open", handler);
    return () => window.removeEventListener("ponyo:cart-open", handler);
  }, []);

  function saveQuantity(id: string, quantity: number) {
    const next = cart.map((item) => item.id === id ? { ...item, qty: Math.min(99, Math.max(1, Math.floor(quantity))) } : item);
    try {
      saveCart(next);
      window.dispatchEvent(new CustomEvent("ponyo:local-cart-update", { detail: next }));
    } catch { /* keep the drawer responsive if storage is disabled */ }
  }

  function removeCartItem(id: string) {
    const next = cart.filter((item) => item.id !== id);
    try {
      saveCart(next);
      window.dispatchEvent(new CustomEvent("ponyo:local-cart-update", { detail: next }));
    } catch { /* keep the drawer responsive if storage is disabled */ }
  }

  function openAccountDrawer() {
    window.dispatchEvent(new Event("ponyo:account-open"));
  }

  function openAccountFromMenu() {
    setMenuOpen(false);
    window.setTimeout(openAccountDrawer, 0);
  }

  return (
    <>
      {isHomepage && (
        <div
          className="campaign-announcement"
          role="region"
          aria-label={t("home.announce_label", "Announcement")}
        >
          <span className="campaign-announcement__sr-only">{announcement}</span>
          <div className="campaign-announcement__static" aria-hidden="true">{announcement}</div>
          <div className="campaign-announcement__viewport" aria-hidden="true">
            <div className="campaign-announcement__track">
              {[0, 1].map((copy) => (
                <div className="campaign-announcement__group" key={copy}>
                  {[0, 1, 2].map((item) => (
                    <span className="campaign-announcement__item" key={item}>
                      <span>{announcement}</span>
                      <span className="campaign-announcement__separator">✧</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <header
        className="store-header"
        id="site-header"
        onPointerLeave={() => setDesktopMenuOpen(false)}
        onBlurCapture={(event) => {
          const nextTarget = event.relatedTarget;
          if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setDesktopMenuOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && desktopMenuOpen) {
            setDesktopMenuOpen(false);
            event.currentTarget.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
          }
        }}
      >
        <div className="store-header-main" data-header-nav-group>
          <button
            className="store-icon-button menu-toggle"
            type="button"
            aria-label={t("header.menu", "Open menu")}
            aria-expanded={menuOpen || desktopMenuOpen}
            aria-controls="desktop-navigation-panel mobile-navigation-panel"
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse" && window.matchMedia("(min-width: 768px)").matches) setDesktopMenuOpen(true);
            }}
            onFocus={() => {
              if (window.matchMedia("(min-width: 768px)").matches) setDesktopMenuOpen(true);
            }}
            onClick={() => {
              if (window.matchMedia("(max-width: 767px)").matches) {
                setMenuOpen(true);
              } else {
                setDesktopMenuOpen(true);
              }
            }}
          >
            <span className="menu-glyph" aria-hidden="true">
              <span className="menu-glyph-line" />
              <span className="menu-glyph-line" />
              <span className="menu-glyph-line" />
            </span>
          </button>
          <div className="store-brand-group">
            <Link href="/" className="store-logo-mark" aria-hidden="true" tabIndex={-1}><Image src="/ponyo-jellyfish.png" alt="" width={40} height={40} className="store-logo-image" /></Link>
            <Link href="/" className="store-logo" aria-label={t("home.header.home", "Ponyo home")}>PONYO</Link>
          </div>
          <StoreSearch />
          <div className="store-actions">
            {storefrontFeatures.customerAccounts && <button type="button" className="store-icon-button account-icon-trigger" aria-label={t("home.header.profile", "My profile")} title={t("home.header.profile", "My profile")} onClick={openAccountDrawer}><PersonGlyph /></button>}
            {storefrontFeatures.commerce && <button className="store-icon-button bag-button" type="button" aria-label={t("home.header.cart", `Cart (${itemCount} items)`, { count: itemCount })} aria-expanded={bagOpen} onClick={() => setBagOpen(true)}><BagGlyph />{itemCount > 0 && <span className="bag-count">{itemCount}</span>}</button>}
          </div>
        </div>
        <div className="store-header-desktop-nav">
          <DesktopSiteNavigation
            pathname={pathname}
            t={t}
            language={language}
            formatPrice={formatPrice}
            wishlistCount={wishlistCount}
            itemCount={itemCount}
            onOpenAccount={openAccountDrawer}
            onOpenCart={() => setBagOpen(true)}
          />
        </div>
        <div
          className={`store-category-slot${desktopMenuOpen ? " is-open" : ""}`}
          id="desktop-navigation-panel"
          aria-hidden={!desktopMenuOpen}
          inert={!desktopMenuOpen}
        >
        <div className="store-category-row">
          <nav className="store-navigation" aria-label={t("static.navigation.main", "Main navigation")}>
            <div className="menu-navigation-group">
              <p>{t("home.header.menu_explore_title", "Explore")}</p>
              {discoveryLinks.map((item) => <MenuNavLink key={item.href} item={item} current={pathname === item.href} onNavigate={() => setDesktopMenuOpen(false)} t={t} />)}
            </div>
            <div className="menu-navigation-group">
              <p>{t("home.header.menu_collections_title", "Shop by collection")}</p>
              <MenuNavLink item={collectionsIndexLink} current={pathname === collectionsIndexLink.href} onNavigate={() => setDesktopMenuOpen(false)} t={t} />
              {productCategoryLinks.map((item) => <MenuNavLink key={item.href} item={item} current={pathname === item.href} onNavigate={() => setDesktopMenuOpen(false)} t={t} />)}
            </div>
            <div className="menu-navigation-group menu-navigation-group--new">
              <p>{t("home.header.menu_new_title", "New arrivals")}</p>
              <MenuNavLink item={newArrivalsLink} current={pathname === newArrivalsLink.href} onNavigate={() => setDesktopMenuOpen(false)} t={t} />
            </div>
          </nav>
        </div>
        <div className="desktop-menu-footer">
          <MenuPreferences className="desktop-menu-preferences" />
          <nav className="desktop-menu-help-links" aria-label={t("home.footer.support", "Help")}>
            <p className="desktop-menu-help-label">{t("home.footer.support", "Help")}</p>
            {storefrontFeatures.commerce && <button type="button" onClick={() => { setDesktopMenuOpen(false); setBagOpen(true); }}><BagGlyph /><span>{t("cart.title", "Your cart")}</span>{itemCount > 0 && <b>{itemCount}</b>}</button>}
            <Link href="/collections/all?view=wishlist" onClick={() => setDesktopMenuOpen(false)}><HeartGlyph /><span>{t("home.header.wishlist", "My Wishlist")}</span>{wishlistCount > 0 && <b>{wishlistCount}</b>}</Link>
            {storefrontFeatures.plushJournal && <Link href="/blogs/news" onClick={() => setDesktopMenuOpen(false)}>{t("home.footer.journal", "The Plush Journal")}</Link>}
            <Link href="/pages/faq" onClick={() => setDesktopMenuOpen(false)}>{t("home.footer.faq", "FAQ & Shipping")}</Link>
            <Link href="/pages/contact" onClick={() => setDesktopMenuOpen(false)}>{t("home.footer.contact", "Contact us")}</Link>
            <Link href="/pages/about" onClick={() => setDesktopMenuOpen(false)}>{t("home.footer.about_link", "About Ponyo")}</Link>
          </nav>
        </div>
        </div>
      </header>

      <dialog ref={menuDialog} id="mobile-navigation-panel" className="mobile-menu-dialog" aria-labelledby="mobile-menu-title" onClose={() => setMenuOpen(false)} onClick={(event) => { if (event.target === menuDialog.current) setMenuOpen(false); }}>
        <div className="mobile-menu-sheet">
          <div className="mobile-menu-heading">
            <strong id="mobile-menu-title">PONYO</strong>
            <button type="button" className="mobile-menu-close" onClick={() => setMenuOpen(false)} aria-label={t("general.close", "Close")}>×</button>
          </div>
          <div className="mobile-menu-content">
            {storefrontFeatures.customerAccounts && <div className="mobile-account-card"><JellyfishMark /><div><strong>{customer ? t("home.header.welcome_back", `Welcome back, ${customer.firstName || "plush friend"}`, { name: customer.firstName || "" }) : t("home.header.welcome", "Welcome to Ponyo")}</strong><span>{customer?.email ?? t("home.header.find_friend", "Find a new forever plush.")}</span></div><button type="button" onClick={openAccountFromMenu}>{customer ? t("home.header.profile", "My profile") : t("home.header.sign_in", "Sign in")}</button></div>}
            <p className="mobile-menu-label">{t("home.header.menu_explore_title", "Explore")}</p>
            <nav className="mobile-primary-links" aria-label={t("static.navigation.shop_menu", "Shop menu")}>
              {discoveryLinks.map((item) => <MenuNavLink key={item.href} item={item} current={pathname === item.href} onNavigate={() => setMenuOpen(false)} t={t} />)}
            </nav>
            <p className="mobile-menu-label">{t("home.header.menu_collections_title", "Shop by collection")}</p>
            <nav className="mobile-primary-links mobile-primary-links--collections" aria-label={t("home.header.menu_collections_title", "Shop by collection")}>
              {productCategoryLinks.map((item) => <MenuNavLink key={item.href} item={item} current={pathname === item.href} onNavigate={() => setMenuOpen(false)} t={t} />)}
            </nav>
            <p className="mobile-menu-label">{t("home.header.menu_new_title", "New arrivals")}</p>
            <nav className="mobile-primary-links">
              <MenuNavLink item={newArrivalsLink} current={pathname === newArrivalsLink.href} onNavigate={() => setMenuOpen(false)} t={t} />
            </nav>
            <section className="mobile-menu-animals" aria-labelledby="mobile-menu-animals-title">
              <p className="mobile-menu-label" id="mobile-menu-animals-title">{t("home.header.desktop_animals", "Animals")}</p>
              <nav className="mobile-menu-animal-grid" aria-label={t("home.header.desktop_animals", "Animals")}>
                {animalFilters.slice(1).map((animal) => {
                  if (!animal.image) return null;
                  return (
                    <Link href={`/collections/all?animal=${animal.slug}`} key={animal.slug} onClick={() => setMenuOpen(false)}>
                      <span className="mobile-menu-animal-image"><Image src={animal.image} alt="" width={48} height={48} /></span>
                      <span>{t(animal.key, animal.name)}</span>
                    </Link>
                  );
                })}
              </nav>
            </section>
            <MenuPreferences className="mobile-menu-preferences" />
            <p className="mobile-menu-label">{t("home.footer.support", "Help")}</p>
            <nav className="mobile-help-links">{storefrontFeatures.commerce && <button type="button" onClick={() => { setMenuOpen(false); setBagOpen(true); }}><span>{t("cart.title", "Your cart")}</span><span className="mobile-help-link-meta">{itemCount > 0 && <b>{itemCount}</b>}<i aria-hidden="true">›</i></span></button>}<Link href="/collections/all?view=wishlist" onClick={() => setMenuOpen(false)}><span>♡ {t("home.header.wishlist", "My Wishlist")}</span>{wishlistCount > 0 && <b>{wishlistCount}</b>}</Link>{storefrontFeatures.plushJournal && <Link href="/blogs/news" onClick={() => setMenuOpen(false)}>{t("home.footer.journal", "The Plush Journal")}</Link>}<Link href="/pages/faq" onClick={() => setMenuOpen(false)}>{t("home.footer.faq", "FAQ & Shipping")}</Link><Link href="/pages/contact" onClick={() => setMenuOpen(false)}>{t("home.footer.contact", "Contact us")}</Link><Link href="/pages/about" onClick={() => setMenuOpen(false)}>{t("home.footer.about_link", "About Ponyo")}</Link></nav>
          </div>
        </div>
      </dialog>

      <nav className="mobile-tab-bar" aria-label={t("tabbar.label", "Quick navigation")}>
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}><span className="tab-icon">⌂</span><small>{t("tabbar.home", "Home")}</small></Link>
        <Link href="/collections/all" className={isAllRoute ? "is-current" : ""} aria-current={isAllRoute ? "page" : undefined}><span className="tab-icon tab-icon--all"><PonyoGlyph /></span><small>{t("tabbar.all", "All")}</small></Link>
        <Link href="/collections" className={isCategoryRoute ? "is-current" : ""} aria-current={isCategoryRoute ? "page" : undefined} aria-label={t("tabbar.categories", "Browse categories")}><span className="tab-icon"><CategoryGlyph /></span><small>{t("tabbar.categories", "Categories")}</small></Link>
      </nav>

      {storefrontFeatures.customerAccounts && <AccountDrawer />}

      {storefrontFeatures.commerce && <dialog ref={cartDialog} className="cart-drawer" aria-label={t("cart.title", "Shopping cart")} onClose={() => setBagOpen(false)} onClick={(event) => { if (event.target === cartDialog.current) setBagOpen(false); }}>
        <div className="cart-drawer-heading"><div><span className="eyebrow">{t("home.cart.kicker", "A little bundle of joy")}</span><h2>{t("cart.title", "Your cart")} <span>({itemCount})</span></h2></div><button type="button" className="store-icon-button" aria-label={t("general.close", "Close cart")} onClick={() => setBagOpen(false)}>×</button></div>
        {cart.length === 0 ? <div className="cart-empty"><span>♡</span><p>{t("cart.empty", "Your cart is empty.")}</p><p>{t("home.cart.empty_body", "Find a rare, premium or giant plush friend to take home.")}</p><Link className="shop-button" href="/shop" onClick={() => setBagOpen(false)}>{t("cart.continue_shopping", "Continue shopping")}</Link>        <div className="cart-empty-links"><span>{t("home.cart.popular", "Shop by type")}</span><Link href="/collections/plush">{t("shop.category.plush_toys", "Plush")}</Link><Link href="/collections/giant">{t("shop.category.giant_plush", "Giant")}</Link><Link href="/collections/home">{t("shop.category.home", "Home")}</Link></div></div> : <div className="cart-drawer-items">{cart.map((item) => {const itemName = t(`product.names.${item.slug}`, item.name); return <div className="cart-drawer-item" key={item.id}>{item.catalogId ? <Link className="cart-drawer-item-image" href={`/products/${item.catalogId}`} onClick={() => setBagOpen(false)}><CartDrawerImage src={item.image} alt={item.imageAlt} /></Link> : <span className="cart-drawer-item-image"><CartDrawerImage src={item.image} alt={item.imageAlt} /></span>}<div className="cart-drawer-item-info"><span>{item.maker}</span>{item.catalogId ? <Link href={`/products/${item.catalogId}`} onClick={() => setBagOpen(false)}>{itemName}</Link> : <span className="cart-drawer-item-title">{itemName}</span>}<strong className="cart-drawer-item-price">{formatPrice(item.price, item.currency)} <small>{t("cart.each", "each")}</small></strong><div className="cart-drawer-item-actions"><div className="cart-line-controls"><button type="button" aria-label={t("cart.decrease_item", `Decrease ${itemName} quantity`, { title: itemName })} disabled={item.qty <= 1} onClick={() => saveQuantity(item.id, item.qty - 1)}>−</button><span>{item.qty}</span><button type="button" aria-label={t("cart.increase_item", `Increase ${itemName} quantity`, { title: itemName })} onClick={() => saveQuantity(item.id, item.qty + 1)}>+</button></div><button type="button" className="cart-remove" onClick={() => removeCartItem(item.id)} aria-label={t("cart.remove", `Remove ${itemName}`, { title: itemName })} title={t("cart.remove_item", "Remove item")}><TrashGlyph /><span>{t("cart.remove_item", "Remove")}</span></button></div></div><b className="cart-drawer-item-total">{formatPrice(item.price * item.qty, item.currency)}</b></div>;})}</div>}
        <div className="cart-drawer-footer"><div><span>{t("cart.subtotal", "Subtotal")}</span><strong>{formatPrice(subtotal, cart[0]?.currency ?? "JPY")}</strong></div><p>{t("cart.taxes_and_shipping_at_checkout", "Shipping and taxes are calculated at checkout.")}</p><Link className="shop-button shop-button-orange" href={cart.length ? "/cart" : "/collections/all"} onClick={() => setBagOpen(false)}>{cart.length ? t("cart.view_cart", "View cart") : t("cart.continue_shopping", "Continue shopping")}<b>→</b></Link></div>
      </dialog>}
    </>
  );
}
