"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocalization } from "@/components/layout/localization-provider";
import { storefrontFeatures } from "@/lib/storefront-features";
import { PRODUCT_CATEGORY_DEFINITIONS, productCategoryTranslationKey } from "@/lib/product-categories";

const productCategoryLinks = PRODUCT_CATEGORY_DEFINITIONS
  .map(({ slug, name }) => [productCategoryTranslationKey(slug), name, `/collections/${slug}`] as const);

const footerGroups = [
  {
    titleKey: "home.footer.shop",
    title: "Shop",
    links: [
      ["home.footer.shop_all", "Shop All", "/collections/all"],
      ...productCategoryLinks,
      ["home.footer.new", "New Arrivals", "/collections/new-arrivals"],
    ],
  },
  {
    titleKey: "home.footer.explore",
    title: "Explore",
    links: [
      ["home.footer.about_link", "About Ponyo", "/pages/about"],
      ["home.footer.journal", "The Plush Journal", "/blogs/news"],
      ["home.footer.request", "Request a plush", "/pages/contact"],
      ["home.footer.partners", "For Makers", "/for-makers"],
    ],
  },
  {
    titleKey: "home.footer.support",
    title: "Support",
    links: [
      ["home.footer.faq", "FAQ & Shipping", "/pages/faq"],
      ["home.footer.drops", "Rare drop alerts", "/rare-alerts"],
      ["home.footer.contact", "Contact Us", "/pages/contact"],
    ],
  },
] as const;

const jellyfishSizes = [28, 18, 24, 16, 28, 18, 24];

const socialLinks = [
  { name: "Instagram", handle: "@hello.byponyo", href: "https://www.instagram.com/hello.byponyo/", icon: "instagram" },
  { name: "TikTok", handle: "@hello.byponyo", href: "https://www.tiktok.com/@hello.byponyo", icon: "tiktok" },
  { name: "YouTube", handle: "Channel: hello.byponyo", href: "https://www.youtube.com/@hello.byponyo", icon: "youtube" },
  { name: "Threads", handle: "@hello.byponyo", href: "https://www.threads.net/@hello.byponyo", icon: "threads" },
] as const;

function Jellyfish({ size, dimmed = false }: { size: number; dimmed?: boolean }) {
  const fill = dimmed ? "#d9b9a9" : "#f4ddd3";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M12 28C12 15 20 6 32 6C44 6 52 15 52 28C52 33 48 36 44 36H20C16 36 12 33 12 28Z" fill={fill} />
      <circle cx="26" cy="23" r="2.4" fill="#2e211d" />
      <circle cx="38" cy="23" r="2.4" fill="#2e211d" />
      <path d="M19 38c0 4-2 6-2 10M27 38c0 5 2 7 0 12M35 38c0 5-1 7 1 12M43 38c0 4 2 6 1 10" stroke={fill} strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function SocialIcon({ name }: { name: (typeof socialLinks)[number]["icon"] }) {
  if (name === "instagram") return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle className="footer-social-icon-dot" cx="17.5" cy="6.8" r="1"/></svg>;
  if (name === "tiktok") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.2a4.2 4.2 0 1 1-3.1-4.05M14 3c.5 3.2 2.4 5.2 5.6 5.5"/></svg>;
  if (name === "youtube") return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path className="footer-social-icon-fill" d="m10 9 5 3-5 3Z"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.8 12.2c0-4.2-2.7-7.1-6.7-7.1-4.1 0-6.9 3.1-6.9 7.3 0 4 2.5 6.7 6.6 6.7 2.2 0 4.1-.7 5.5-2.2"/><path d="M8.8 11.6c.8-1 4.3-1 5.7.1 1.4 1.1 1.1 3.3-.6 4.1-1.6.7-3.8.2-4.2-1.4-.3-1.5 1-2.3 2.5-2.3s3.4.4 4.9 1.4c1.4 1 2.5.4 2.8-.8"/></svg>;
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  const { t } = useLocalization();

  return (
    <footer className="store-footer">
      <div className="footer-wave" aria-hidden="true">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none"><path d="M0 40 C240 0 480 80 720 40 C960 0 1200 80 1440 40 L1440 80 L0 80Z" fill="#2e211d" /></svg>
      </div>
      <div className="footer-jellyfish" aria-hidden="true">
        {jellyfishSizes.map((size, index) => <span key={`${size}-${index}`} style={{ animationDelay: `${-index * 0.8}s`, opacity: size < 20 ? .7 : .95 }}><Jellyfish size={size} dimmed={size < 20} /></span>)}
      </div>
      <div className="footer-inner">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="footer-brand-heading">
              <span className="footer-brand-mark"><Jellyfish size={28} /></span>
              <Link href="/" className="footer-wordmark">PONYO</Link>
            </div>
            <p>{t("home.footer.about", "A home for soft toys—from little character companions to Giant plush, with cozy accents for your space. ♡")}</p>
          </div>
          {footerGroups.map((group) => (
            <nav className="footer-column" key={group.title} aria-label={t(group.titleKey, group.title)}>
              <h2>{t(group.titleKey, group.title)}</h2>
              {group.links.filter(([key]) => key !== "home.footer.journal" || storefrontFeatures.plushJournal).map(([key, fallback, href]) => <Link href={href} key={key}>{t(key, fallback)}</Link>)}
              {group.titleKey === "home.footer.support" && (
                <button
                  type="button"
                  className="footer-assistant-trigger"
                  aria-label={t("ponyo.chat.open", "Chat with Ponyo")}
                  aria-haspopup="dialog"
                  onClick={() => window.dispatchEvent(new Event("ponyo:chat-open"))}
                >
                  <span>{t("ponyo.chat.footer", "Ponyo Assistant")}</span>
                </button>
              )}
            </nav>
          ))}
        </div>
        <div className="footer-plush-lineup" role="img" aria-label={t("static.footer.plush_friends", "A gathering of Ponyo plush friends")}>
          <Image src="/images/footer-plush-lineup.png" alt="" fill sizes="(max-width: 767px) 100vw, 1440px" />
        </div>
        <section className="footer-social" aria-labelledby="footer-social-title">
          <div className="footer-social-copy">
            <span>{t("home.footer.social_eyebrow", "LET’S BE FRIENDS")}</span>
            <h2 id="footer-social-title">{t("home.footer.social_title", "A little more Ponyo")}</h2>
            <p>{t("home.footer.social_body", "Follow along for new plush friends, cozy corners, and little everyday joys.")}</p>
          </div>
          <nav className="footer-social-links" aria-label={t("home.footer.social_title", "Ponyo social channels")}>
            {socialLinks.map((social) => <a key={social.name} href={social.href} target="_blank" rel="noreferrer noopener" aria-label={`${social.name} ${social.handle}`}><span className="footer-social-icon"><SocialIcon name={social.icon} /></span><span className="footer-social-label"><strong>{social.name}</strong><small>{social.handle}</small></span><span className="footer-social-arrow" aria-hidden="true">↗</span></a>)}
          </nav>
        </section>
        <div className="footer-legal">
          <p>© {year} Ponyo. {t("home.footer.rights", "All rights reserved.")}</p>
          <nav aria-label={t("home.footer.policies", "Policies")}>
            <Link href="/pages/privacy-policy">{t("home.footer.privacy", "Privacy Policy")}</Link>
            <Link href="/pages/terms-of-service">{t("home.footer.terms", "Terms of Service")}</Link>
            <Link href="/pages/returns-policy">{t("home.footer.returns", "Returns & Refunds")}</Link>
            <Link href="/pages/specified-commercial-transactions-act-disclosure">{t("home.footer.commercial", "Commercial Transactions")}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}