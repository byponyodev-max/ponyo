import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteFrame } from "@/components/layout/site-frame";
import { getLocalizedProducts } from "@/services/localized-products.server";
import type { Product } from "@/types/product";

type Query = Record<string, string | string[] | undefined>;
type MakerCard = {
	slug: string;
	name: string;
	story: string;
	specialties: string[];
	products: Product[];
	featured: boolean;
	madeToOrder: boolean;
};

const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations();
	return { title: t("navigation.store.makers") };
}

export default async function MakersPage({ searchParams }: { searchParams: Promise<Query> }) {
	const [query, products, t] = await Promise.all([
		searchParams,
		getLocalizedProducts("?limit=100"),
		getTranslations(),
	]);
	const featuredOnly = first(query.featured) === "true";
	const madeToOrderOnly = first(query.made_to_order) === "true";
	const makerMap = new Map<string, MakerCard>();
	const translate = (key: string, fallback: string) => t.has(key) ? t(key) : fallback;

	for (const product of products) {
		const slug = product.makerSlug?.trim();
		if (!slug) continue;
		let maker = makerMap.get(slug);
		if (!maker) {
			maker = {
				slug,
				name: product.makerName?.trim() || product.brandName?.trim() || product.supplierName,
				story: product.makerStory?.trim() || "",
				specialties: product.makerSpecialties ?? [],
				products: [],
				featured: false,
				madeToOrder: false,
			};
			makerMap.set(slug, maker);
		}
		maker.products.push(product);
		if (!maker.story && product.makerStory?.trim()) maker.story = product.makerStory.trim();
		const descriptors = [...(product.tags ?? []), ...(product.makerSpecialties ?? [])].join(" ");
		maker.featured ||= /\bfeatured(?:[\s_-]?maker)?\b/i.test(descriptors);
		maker.madeToOrder ||= /\bmade[\s_-]*to[\s_-]*order\b/i.test(descriptors);
	}

	const makers = [...makerMap.values()]
		.filter((maker) => !featuredOnly || maker.featured)
		.filter((maker) => !madeToOrderOnly || maker.madeToOrder)
		.sort((left, right) => left.name.localeCompare(right.name));
	const title = featuredOnly
		? t("navigation.store.featured_maker")
		: madeToOrderOnly
			? t("navigation.store.made_to_order")
			: t("navigation.store.makers");

	return (
		<SiteFrame className="store-page makers-directory-page">
			<div className="makers-directory store-container">
				<header className="makers-directory-heading">
					<p className="eyebrow">PONYO · {t("navigation.store.makers")}</p>
					<h1>{title}</h1>
					<p>{translate("maker.directory.intro", "Discover the people behind Ponyo’s soft finds.")}</p>
				</header>
				{makers.length ? (
					<div className="makers-directory-grid">
						{makers.map((maker) => {
							const imageProduct = maker.products[0];
							return (
								<Link className="makers-directory-card" href={`/makers/${encodeURIComponent(maker.slug)}`} key={maker.slug}>
									<span className="makers-directory-image">
										<Image src={imageProduct.image} alt="" fill unoptimized={typeof imageProduct.image === "string" && imageProduct.image.startsWith("http")} sizes="(max-width: 700px) 90vw, 30vw" />
									</span>
									<span className="makers-directory-copy">
										{maker.featured && <small className="makers-directory-featured">{translate("maker.directory.featured_label", "Featured maker")}</small>}
										<strong>{maker.name}</strong>
										<span>{maker.story || maker.specialties.join(" · ") || translate("maker.directory.intro", "Discover the people behind Ponyo’s soft finds.")}</span>
										<small>{t("maker.directory.pieces_count", { count: maker.products.length })}<i aria-hidden="true">→</i></small>
									</span>
								</Link>
							);
						})}
					</div>
				) : (
					<div className="makers-directory-empty">
						<span aria-hidden="true">✦</span>
						<h2>{translate("maker.directory.empty_title", "We’re getting to know our makers.")}</h2>
						<p>{translate("maker.directory.empty_body", "Maker profiles will appear here as the Ponyo catalog grows.")}</p>
						<Link href="/for-makers">{translate("maker.directory.for_makers", "For makers")} <span aria-hidden="true">→</span></Link>
					</div>
				)}
			</div>
		</SiteFrame>
	);
}
