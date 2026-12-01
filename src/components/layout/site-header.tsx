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
import { PRODUCT_CATEGORY_DEFINITIONS, productCategoryTranslationKey } from "@/lib/product-categories";

const productCategoryLinks = PRODUCT_CATEGORY_DEFINITIONS
  .filter((category) => !category.parentSlug)
  .map(({ slug, name }) => ({
    title: name,
    key: productCategoryTranslationKey(slug),
    href: `/collections/${slug}`,
  }));

const mainLinks = [
  { title: "Discover", key: "home.header.discover", href: "/" },
  { title: "Shop All", key: "home.footer.shop_all", href: "/collections/all" },
  ...productCategoryLinks,
  { title: "New Arrivals", key: "home.footer.new", href: "/collections/new-arrivals" },
];

const animalCategories = [
  { title: "Bears", href: "/collections/bears", image: "/images/catalog/maker-bear.jpg" },
  { title: "Bunnies", href: "/collections/bunnies", image: "/images/catalog/maker-bunny.jpg" },
  { title: "Cats", href: "/collections/cats", image: "/images/catalog/maker-cat.jpg" },
  { title: "Cute Characters", href: "/collections/characters", image: "/images/catalog/maker-dinosaur.jpg" },
  { title: "Pandas", href: "/collections/pandas", image: "/images/catalog/ponyo-12.png" },
  { title: "Penguins", href: "/collections/penguins", image: "/images/catalog/maker-penguin.jpg" },
];

const collectibleCategories = animalCategories;

function DesktopCollectiblesMenu({ onNavigate }: { onNavigate?: () => void } = {}) {
  const { t } = useLocalization();
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);

  return (
    <details
      ref={menu}
      className="desktop-collectibles-menu"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") event.currentTarget.open = true; }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") event.currentTarget.open = false; }}
      onFocusCapture={(event) => { event.currentTarget.open = true; }}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.currentTarget.querySelector("summary")?.focus();
          event.currentTarget.open = false;
        }
      }}
    >
      <summary>{t("home.header.collectibles", "Collectibles")}</summary>
      <div className="desktop-collectibles-panel">
        {collectibleCategories.map((item) => <Link key={item.title} href={item.href} onClick={() => { if (menu.current) menu.current.open = false; onNavigate?.(); }}>
          <Image src={item.image} alt="" width={44} height={44} />
          <span>{t(`home.categories.${item.title === "Cute Characters" ? "characters" : item.title.toLowerCase()}`, item.title)}</span>
          <span className="desktop-collectibles-arrow" aria-hidden="true">→</span>
        </Link>)}
      </div>
    </details>
  );
}

function JellyfishMark({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 64 64" aria-hidden="true"><path d="M12 28C12 15 20 6 32 6C44 6 52 15 52 28C52 33 48 36 44 36H20C16 36 12 33 12 28Z" fill="var(--color-accent,#a2502f)"/><circle cx="26" cy="23" r="2.6" fill="#3f302b"/><circle cx="38" cy="23" r="2.6" fill="#3f302b"/><path d="M22 29c1.4 1.6 3 1.6 4.4 0" fill="none" stroke="#3f302b" strokeWidth="2" strokeLinecap="round"/><path d="M19 38c0 4-2 6-2 10M27 38c0 5 2 7 0 12M35 38c0 5-1 7 1 12M43 38c0 4 2 6 1 10" fill="none" stroke="var(--color-accent,#a2502f)" strokeWidth="3" strokeLinecap="round"/></svg>;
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
    onError={() => { if (imageSource !== "/images/plushies-home-2.png") setImageSource("/images/plushies-home-2.png"); }} />;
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
  const { t, formatPrice } = useLocalization();
  const { customer } = useCustomerSession();
  const localCart = useCartItems();
  const cart = localCart;
  const menuDialog = useRef<HTMLDialogElement>(null);
  const cartDialog = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<"root" | "collectibles">("root");
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const wishlistCount = useWishlistCount();
  const [bagOpen, setBagOpen] = useState(false);
  const itemCount = cart.reduce((total, item) => total + item.qty, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.qty, 0);
  const isTopPicksRoute = pathname.startsWith("/collections/premium");
  const isForYouRoute = pathname.startsWith("/collections/new-arrivals");
  const isCategoryRoute = pathname === "/collections" || pathname === "/shop" || pathname.startsWith("/shop?") || (pathname.startsWith("/collections/") && !isTopPicksRoute && !isForYouRoute);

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
                setActiveMenu("root");
                setMenuOpen(true);
              } else {
                setDesktopMenuOpen(true);
              }
            }}
          >
            <span className="menu-glyph" aria-hidden="true">☰</span>
          </button>
          <div className="store-brand-group">
            <Link href="/" className="store-logo-mark" aria-hidden="true" tabIndex={-1}><JellyfishMark /></Link>
            <Link href="/" className="store-logo" aria-label={t("home.header.home", "Ponyo home")}>PONYO</Link>
          </div>
          <StoreSearch />
          <div className="store-actions">
            <div className="desktop-header-localization"><LocalizationPicker compact /></div>
            <Link href="/collections/all?view=wishlist" className="store-icon-button" aria-label={t("home.header.wishlist", `My Wishlist${wishlistCount ? `, ${wishlistCount} saved` : ""}`, { count: wishlistCount })}><HeartGlyph />{wishlistCount > 0 && <span className="wishlist-count">{wishlistCount}</span>}</Link>
            {storefrontFeatures.customerAccounts && <button type="button" className="store-icon-button account-icon-trigger" aria-label={t("home.header.profile", "My profile")} title={t("home.header.profile", "My profile")} onClick={openAccountDrawer}><PersonGlyph /></button>}
            {storefrontFeatures.commerce && <button className="store-icon-button bag-button" type="button" aria-label={t("home.header.cart", `Cart (${itemCount} items)`, { count: itemCount })} aria-expanded={bagOpen} onClick={() => setBagOpen(true)}><BagGlyph />{itemCount > 0 && <span className="bag-count">{itemCount}</span>}</button>}
          </div>
        </div>
        <div
          className={`store-category-slot${desktopMenuOpen ? " is-open" : ""}`}
          id="desktop-navigation-panel"
          aria-hidden={!desktopMenuOpen}
          inert={!desktopMenuOpen}
        >
        <div className="store-category-row">
          <nav className="store-navigation" aria-label={t("static.navigation.main", "Main navigation")}>
            {mainLinks.map((item) => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setDesktopMenuOpen(false)}>{t(item.key, item.title)}</Link>)}
            <DesktopCollectiblesMenu onNavigate={() => setDesktopMenuOpen(false)} />
          </nav>
          <section className="desktop-menu-featured" aria-label={t("home.header.shop_by_type", "Shop by type")}>
            <p>{t("home.header.shop_by_type", "Shop by type")}</p>
            <div>{animalCategories.slice(0, 4).map((item) => <Link key={item.title} href={item.href} onClick={() => setDesktopMenuOpen(false)}><Image src={item.image} alt="" width={300} height={220} /><span>{t(`home.categories.${item.title === "Cute Characters" ? "characters" : item.title.toLowerCase()}`, item.title)}</span></Link>)}</div>
          </section>
        </div>
        </div>
      </header>

      <dialog ref={menuDialog} id="mobile-navigation-panel" className="mobile-menu-dialog" aria-labelledby="mobile-menu-title" onClose={() => setMenuOpen(false)} onClick={(event) => { if (event.target === menuDialog.current) setMenuOpen(false); }}>
        <div className="mobile-menu-sheet">
          <div className="mobile-menu-heading">
            {activeMenu !== "root" && <button type="button" className="mobile-menu-back" onClick={() => setActiveMenu("root")} aria-label={t("general.back", "Back")}>‹ <span>{t("general.back", "Back")}</span></button>}
            <strong id="mobile-menu-title">{activeMenu === "root" ? "PONYO" : t("home.header.collectibles", "Collectibles")}</strong>
            <button type="button" className="mobile-menu-close" onClick={() => setMenuOpen(false)} aria-label={t("general.close", "Close")}>×</button>
          </div>
          <div className="mobile-menu-content">
            {activeMenu === "root" ? <>
              <div className="mobile-menu-preferences"><LocalizationPicker /></div>
              {storefrontFeatures.customerAccounts && <div className="mobile-account-card"><JellyfishMark /><div><strong>{customer ? t("home.header.welcome_back", `Welcome back, ${customer.firstName || "plush friend"}`, { name: customer.firstName || "" }) : t("home.header.welcome", "Welcome to Ponyo")}</strong><span>{customer?.email ?? t("home.header.find_friend", "Find a new forever plush.")}</span></div><button type="button" onClick={openAccountFromMenu}>{customer ? t("home.header.profile", "My profile") : t("home.header.sign_in", "Sign in")}</button></div>}
              <p className="mobile-menu-label">{t("home.footer.shop", "Shop")}</p>
              <nav className="mobile-primary-links" aria-label={t("static.navigation.shop_menu", "Shop menu")}>
                {mainLinks.map((item) => <Link key={item.title} href={item.href} onClick={() => setMenuOpen(false)}>{t(item.key, item.title)}<span aria-hidden="true">›</span></Link>)}
                <button type="button" onClick={() => setActiveMenu("collectibles")}>{t("home.header.collectibles", "Collectibles")}<span aria-hidden="true">›</span></button>
              </nav>
              <p className="mobile-menu-label">{t("home.header.shop_by_type", "Shop by type")}</p>
              <div className="mobile-category-tiles">{animalCategories.map((item) => <Link href={item.href} key={item.title} onClick={() => setMenuOpen(false)}><Image src={item.image} alt="" width={56} height={56} /><span>{t(`home.categories.${item.title === "Cute Characters" ? "characters" : item.title.toLowerCase()}`, item.title)}</span></Link>)}</div>
              <Link className="mobile-domina-card" href="/pages/domina-xl" onClick={() => setMenuOpen(false)}><Image src="/images/catalog/ponyo-3.png" alt="" width={68} height={68} /><span><b>{t("home.header.domina", "DOMINA by Ponyo")}</b><small>{t("home.header.giant_plush_range", "Giant plush from 70 to 120 cm")}</small></span><i>›</i></Link>
              <p className="mobile-menu-label">{t("home.footer.support", "Help")}</p>
              <nav className="mobile-help-links">{storefrontFeatures.commerce && <button type="button" onClick={() => { setMenuOpen(false); setBagOpen(true); }}><span>{t("cart.title", "Your cart")}</span><span className="mobile-help-link-meta">{itemCount > 0 && <b>{itemCount}</b>}<i aria-hidden="true">›</i></span></button>}<Link href="/collections/all?view=wishlist" onClick={() => setMenuOpen(false)}><span>♡ {t("home.header.wishlist", "My Wishlist")}</span>{wishlistCount > 0 && <b>{wishlistCount}</b>}</Link>{storefrontFeatures.plushJournal && <Link href="/blogs/news" onClick={() => setMenuOpen(false)}>{t("home.footer.journal", "The Plush Journal")}</Link>}<Link href="/pages/faq" onClick={() => setMenuOpen(false)}>{t("home.footer.faq", "FAQ & Shipping")}</Link><Link href="/pages/contact" onClick={() => setMenuOpen(false)}>{t("home.footer.contact", "Contact us")}</Link><Link href="/pages/about" onClick={() => setMenuOpen(false)}>{t("home.footer.about_link", "About Ponyo")}</Link></nav>
            </> : <div className="mobile-submenu-grid">{animalCategories.map((item) => <Link href={item.href} key={item.title} onClick={() => setMenuOpen(false)}><Image src={item.image} alt="" width={40} height={40} />{t(`home.categories.${item.title === "Cute Characters" ? "characters" : item.title.toLowerCase()}`, item.title)}<span>›</span></Link>)}</div>}
          </div>
        </div>
      </dialog>

      <nav className={`mobile-tab-bar${!storefrontFeatures.commerce && !storefrontFeatures.customerAccounts ? " mobile-tab-bar--p0" : ""}`} aria-label={t("tabbar.label", "Quick navigation")}>
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}><span className="tab-icon">⌂</span><small>{t("tabbar.home", "Home")}</small></Link>
        <Link href="/collections" className={isCategoryRoute ? "is-current" : ""} aria-current={isCategoryRoute ? "page" : undefined} aria-label={t("tabbar.categories", "Browse categories")}><span className="tab-icon"><CategoryGlyph /></span><small>{t("tabbar.categories", "Categories")}</small></Link>
        {storefrontFeatures.commerce && <button type="button" className="mobile-cart-tab" aria-current={pathname === "/cart" || pathname === "/checkout" ? "page" : undefined} aria-label={t("home.header.open_cart", `Open cart, ${itemCount} items`, { count: itemCount })} onClick={() => setBagOpen(true)}><span className="tab-icon"><BagGlyph />{itemCount > 0 && <b className="mobile-cart-tab-count">{itemCount}</b>}</span><small>{t("cart.title", "Cart")}</small></button>}
        <Link href="/collections/new-arrivals" aria-current={isForYouRoute ? "page" : undefined}><span className="tab-icon"><JellyfishMark className="mobile-tab-jellyfish" /></span><small>{t("tabbar.for_you", "For You")}</small></Link>
        {storefrontFeatures.customerAccounts && <button type="button" className="mobile-account-tab" aria-current={pathname.startsWith("/account") || pathname === "/orders" ? "page" : undefined} onClick={openAccountDrawer} aria-label={t("home.header.open_account", "Open my account")}><span className="tab-icon"><PersonGlyph /></span><small>{t("tabbar.me", "Me")}</small></button>}
      </nav>

      {storefrontFeatures.customerAccounts && <AccountDrawer />}

      {storefrontFeatures.commerce && <dialog ref={cartDialog} className="cart-drawer" aria-label={t("cart.title", "Shopping cart")} onClose={() => setBagOpen(false)} onClick={(event) => { if (event.target === cartDialog.current) setBagOpen(false); }}>
        <div className="cart-drawer-heading"><div><span className="eyebrow">{t("home.cart.kicker", "A little bundle of joy")}</span><h2>{t("cart.title", "Your cart")} <span>({itemCount})</span></h2></div><button type="button" className="store-icon-button" aria-label={t("general.close", "Close cart")} onClick={() => setBagOpen(false)}>×</button></div>
        {cart.length === 0 ? <div className="cart-empty"><span>♡</span><p>{t("cart.empty", "Your cart is empty.")}</p><p>{t("home.cart.empty_body", "Find a rare, premium or giant plush friend to take home.")}</p><Link className="shop-button" href="/shop" onClick={() => setBagOpen(false)}>{t("cart.continue_shopping", "Continue shopping")}</Link>        <div className="cart-empty-links"><span>{t("home.cart.popular", "Shop by type")}</span><Link href="/collections/plush-toys">{t("shop.category.plush_toys", "Plush Toys")}</Link><Link href="/collections/oversized">{t("shop.category.oversized", "Oversized")}</Link><Link href="/collections/new-arrivals">{t("home.footer.new", "New Arrivals")}</Link></div></div> : <div className="cart-drawer-items">{cart.map((item) => {const itemName = t(`product.names.${item.slug}`, item.name); return <div className="cart-drawer-item" key={item.id}>{item.catalogId ? <Link className="cart-drawer-item-image" href={`/products/${item.catalogId}`} onClick={() => setBagOpen(false)}><CartDrawerImage src={item.image} alt={item.imageAlt} /></Link> : <span className="cart-drawer-item-image"><CartDrawerImage src={item.image} alt={item.imageAlt} /></span>}<div className="cart-drawer-item-info"><span>{item.maker}</span>{item.catalogId ? <Link href={`/products/${item.catalogId}`} onClick={() => setBagOpen(false)}>{itemName}</Link> : <span className="cart-drawer-item-title">{itemName}</span>}<strong className="cart-drawer-item-price">{formatPrice(item.price, item.currency)} <small>{t("cart.each", "each")}</small></strong><div className="cart-drawer-item-actions"><div className="cart-line-controls"><button type="button" aria-label={t("cart.decrease_item", `Decrease ${itemName} quantity`, { title: itemName })} disabled={item.qty <= 1} onClick={() => saveQuantity(item.id, item.qty - 1)}>−</button><span>{item.qty}</span><button type="button" aria-label={t("cart.increase_item", `Increase ${itemName} quantity`, { title: itemName })} onClick={() => saveQuantity(item.id, item.qty + 1)}>+</button></div><button type="button" className="cart-remove" onClick={() => removeCartItem(item.id)} aria-label={t("cart.remove", `Remove ${itemName}`, { title: itemName })} title={t("cart.remove_item", "Remove item")}><TrashGlyph /><span>{t("cart.remove_item", "Remove")}</span></button></div></div><b className="cart-drawer-item-total">{formatPrice(item.price * item.qty, item.currency)}</b></div>;})}</div>}
        <div className="cart-drawer-footer"><div><span>{t("cart.subtotal", "Subtotal")}</span><strong>{formatPrice(subtotal, cart[0]?.currency ?? "JPY")}</strong></div><p>{t("cart.taxes_and_shipping_at_checkout", "Shipping and taxes are calculated at checkout.")}</p><Link className="shop-button shop-button-orange" href={cart.length ? "/cart" : "/collections/all"} onClick={() => setBagOpen(false)}>{cart.length ? t("cart.view_cart", "View cart") : t("cart.continue_shopping", "Continue shopping")}<b>→</b></Link></div>
      </dialog>}
    </>
  );
}
