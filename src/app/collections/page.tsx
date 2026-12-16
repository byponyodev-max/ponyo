import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteFrame } from "@/components/layout/site-frame";
import { STORE_NAVIGATION } from "@/lib/store-navigation";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations();
	return { title: t("tabbar.categories") };
}

export default async function CollectionsPage() {
	const t = await getTranslations();
	const translate = (key: string, fallback: string) => t.has(key) ? t(key) : fallback;
	return (
		<SiteFrame className="store-page collections-landing-page">
			<div className="collections-landing">
				<header className="collections-landing-hero">
					<div className="collections-landing-hero-copy">
						<p className="eyebrow">PONYO · {translate("tabbar.categories", "Categories")}</p>
						<h1>{translate("navigation.store.explore_all", "Explore all")}</h1>
						<p>{t("static.collections.hero.body")}</p>
					</div>
				</header>
				<nav className="collections-mobile-directory" aria-label={translate("static.navigation.main", "Main navigation")}>
					{STORE_NAVIGATION.map((item, index) => (
						<section className="collections-directory-section" key={item.id} aria-labelledby={`collections-directory-${item.id}`}>
							<div className="collections-directory-heading">
								<span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
								<h2 id={`collections-directory-${item.id}`}>
									<Link href={item.href}>{translate(item.key, item.title)}</Link>
								</h2>
								<Link className="collections-directory-arrow" href={item.href} aria-label={translate(item.key, item.title)}>→</Link>
							</div>
							{item.children && (
								<div className="collections-directory-links">
									{item.children.map((child) => (
										<Link href={child.href} key={child.id}>{translate(child.key, child.title)}<span aria-hidden="true">↗</span></Link>
									))}
								</div>
							)}
						</section>
					))}
				</nav>
				<p className="collections-desktop-note">{translate("navigation.store.desktop_menu_note", "Browse the seven collections in the menu above.")}</p>
			</div>
		</SiteFrame>
	);
}
