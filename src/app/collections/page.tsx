import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteFrame } from "@/components/layout/site-frame";
import { CollectionsAvailabilitySections } from "@/components/collections/collections-availability-sections";
import { getLocalizedProducts, getProductCategories } from "@/services/localized-products.server";
import { getProductCategorySlug, orderProductCategories, PRODUCT_CATEGORY_ROOT_SLUGS, productCategoryTranslationKey } from "@/lib/product-categories";
import { animalFilters } from "@/lib/product-animals";
import type { ProductCategory } from "@/services/ponyo-api.client";
import type { Product } from "@/types/product";

const categoryFallbackImages: Record<string, string> = {
	plush: "/images/categories/collections/plush.png",
	giant: "/images/categories/collections/giant.png",
	home: "/images/categories/collections/home.png",
};

const animalCollections = animalFilters.flatMap((animal) => animal.image
	? [{
		titleKey: `static.collections.animal.${animal.slug}`,
		slug: animal.slug,
		image: animal.image,
	}]
	: []);

function productsForCategory(products: Product[], category: ProductCategory) {
	return products.filter((product) => getProductCategorySlug(product) === category.slug);
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations();
	return { title: t("static.collections.metadata.title") };
}

export default async function CollectionsPage() {
	const t = await getTranslations();
	const [products, categoryData] = await Promise.all([getLocalizedProducts("sort=newest&limit=100"), getProductCategories()]);
	const rootCategorySlugs = new Set<string>(PRODUCT_CATEGORY_ROOT_SLUGS);
	const categories = orderProductCategories(categoryData).filter((category) =>
		!category.parentId && rootCategorySlugs.has(category.slug),
	);
	const categoryLabel = (category: ProductCategory) => {
		const key = productCategoryTranslationKey(category.slug);
		return t.has(key) ? t(key) : category.name;
	};
	const featuredCards = [
		...categories.map((category) => {
			const matching = productsForCategory(products, category);
			return {
				slug: category.slug,
				href: `/collections/${category.slug}`,
				image: categoryFallbackImages[category.slug] ?? matching[0]?.image ?? "/images/ponyo-plushies.png",
				eyebrow: t("static.collections.featured.eyebrow"),
				title: categoryLabel(category),
				description: category.slug === "giant"
					? "Room-filling plush for big hugs."
					: category.slug === "home"
						? "Soft comforts and playful accents for home."
						: "A soft new friend for every day.",
			};
		}),
		{
			slug: "new-arrivals",
			href: "/collections/new-arrivals",
			image: "/images/categories/collections/new-arrival.png",
			eyebrow: t("static.collections.feature.new.eyebrow"),
			title: t("static.collections.feature.new.title"),
			description: t("static.collections.feature.new.body"),
		},
	];
	return (
		<SiteFrame className="store-page collections-landing-page">
			<div className="collections-landing">
				<header className="collections-landing-hero">
					<div className="collections-landing-hero-copy">
						<p className="eyebrow">{t("static.collections.hero.eyebrow")}</p>
						<h1>{t("static.collections.hero.title_lead")} <em>{t("static.collections.hero.title_accent")}</em></h1>
						<p>{t("static.collections.hero.body")}</p>
						<div className="collections-landing-actions">
							<Link className="shop-button shop-button-orange" href="/collections/all">{t("static.collections.hero.shop_all")} <b>→</b></Link>
							<a className="collections-size-link" href="#shop-by-size">{t("static.collections.hero.shop_size")} <span aria-hidden="true">↓</span></a>
						</div>
					</div>
				</header>
				<div className="collections-landing-divider" aria-hidden="true"><span>✦</span></div>

				<section className="collections-featured" aria-labelledby="collections-featured-title">
					<div className="collections-section-heading"><div><p className="eyebrow">{t("static.collections.featured.eyebrow")}</p><h2 id="collections-featured-title">{t("static.collections.featured.title")}</h2><p>{t("static.collections.featured.body")}</p></div><Link href="/collections/all">{t("static.collections.featured.view_all")} <span aria-hidden="true">→</span></Link></div>
					<div className="collections-featured-grid">{featuredCards.map((collection) => {
						return <Link className={`collections-feature-card collections-feature-card--${collection.slug}`} href={collection.href} key={collection.slug}>
							<Image src={collection.image} alt="" fill quality={90} sizes="(max-width: 767px) 48vw, 16vw" />
							<span className="collections-feature-shade" />
							<span className="collections-feature-copy"><small>{collection.eyebrow}</small><strong>{collection.title}</strong><span>{collection.description}</span><b><span>{t("static.collections.explore")}</span><i aria-hidden="true">→</i></b></span>
						</Link>;
					})}</div>
				</section>

				<section className="collections-animal-section" aria-labelledby="collections-animal-title">
					<div className="collections-section-heading"><div><p className="eyebrow">{t("static.collections.animals.eyebrow")}</p><h2 id="collections-animal-title">{t("static.collections.animals.title")}</h2><p>{t("static.collections.animals.body")}</p></div></div>
					<div className="collections-animal-grid">{animalCollections.map((collection) => {
						return <Link href={`/collections/all?animal=${collection.slug}`} key={collection.slug} className="collections-animal-card">
							<span className="collections-animal-image"><Image src={collection.image} alt="" fill sizes="(max-width: 600px) 42vw, 150px" /></span>
							<span className="collections-animal-copy"><strong>{t(collection.titleKey)}</strong><small>{t("static.collections.explore")}</small></span><b aria-hidden="true">→</b>
						</Link>;
					})}</div>
				</section>

				<section className="collections-size-section" id="shop-by-size" aria-labelledby="collections-size-title">
					<div><p className="eyebrow">{t("static.collections.size.eyebrow")}</p><h2 id="collections-size-title">{t("static.collections.size.title")}</h2><p>{t("static.collections.size.body")}</p></div>
					<div className="collections-size-grid">{[
						{ name: t("static.collections.size.small"), key: "Small", range: t("static.collections.size.small_range") },
						{ name: t("static.collections.size.medium"), key: "Medium", range: t("static.collections.size.medium_range") },
						{ name: t("static.collections.size.large"), key: "Large", range: t("static.collections.size.large_range") },
						{ name: t("static.collections.size.giant"), key: "Giant", range: t("static.collections.size.giant_range") },
					].map((size) => <Link href={`/collections/all?size=${size.key}`} key={size.key}><span>{size.name}</span><small>{size.range}</small><b aria-hidden="true">→</b></Link>)}</div>
				</section>

				<CollectionsAvailabilitySections products={products} />
			</div>
		</SiteFrame>
	);
}
