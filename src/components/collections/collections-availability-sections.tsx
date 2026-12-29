"use client";

import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { useLocalization } from "@/components/layout/localization-provider";
import { filterProductsByCountryAvailability } from "@/lib/product-shipping";
import type { Product } from "@/types/product";

export function CollectionsAvailabilitySections({ products }: { products: Product[] }) {
	const { country, t } = useLocalization();
	const unavailableProducts = filterProductsByCountryAvailability(products, country, "unavailable").slice(0, 6);

	return (
		<>
			{unavailableProducts.length > 0 && (
				<section className="collections-unavailable" aria-labelledby="collections-unavailable-title">
					<div className="collections-section-heading">
						<div>
							<p className="eyebrow">{t("collections.delivery_unavailable.eyebrow", "FOR YOUR DESTINATION")}</p>
							<h2 id="collections-unavailable-title">{t("collections.delivery_unavailable.title", "Delivery may vary by destination")}</h2>
							<p>{t("collections.delivery_unavailable.description", "These items can’t currently be delivered to your selected destination.")}</p>
						</div>
						<Link href="/collections/all?delivery=unavailable">
							{t("collections.delivery_unavailable.see_all", "See all")} <span aria-hidden="true">→</span>
						</Link>
					</div>
					<ProductGrid products={unavailableProducts} compact preserveOrder />
				</section>
			)}
		</>
	);
}
