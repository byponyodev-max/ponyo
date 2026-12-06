/**
 * @param {import("../types/product").Product[]} products
 * @param {string} sort
 * @param {string} search
 * @param {Set<string>} trendingHandles
 * @returns {import("../types/product").Product[]}
 */
export function sortProductsByOption(products, sort, search, trendingHandles) {
	const searchTerm = search.toLowerCase();
	const publishedTime = (product) => {
		const timestamp = Date.parse(product.publishedAt ?? "");
		return Number.isFinite(timestamp) ? timestamp : 0;
	};

	return [...products].sort((a, b) => {
		if (sort === "featured") {
			const rank = (product) => trendingHandles.has(product.slug)
				? 0
				: product.tags?.includes("new-arrival")
					? 1
					: 2;
			return rank(a) - rank(b) || a.name.localeCompare(b.name);
		}
		if (sort === "best-selling" || sort === "created-descending") {
			return publishedTime(b) - publishedTime(a);
		}
		if (sort === "relevance" && searchTerm) {
			const rank = (product) => product.name.toLowerCase().startsWith(searchTerm)
				? 0
				: product.name.toLowerCase().includes(searchTerm)
					? 1
					: 2;
			return rank(a) - rank(b) || a.name.localeCompare(b.name);
		}
		if (sort === "price-ascending") return a.priceAmount - b.priceAmount;
		if (sort === "price-descending") return b.priceAmount - a.priceAmount;
		if (sort === "title-descending") return b.name.localeCompare(a.name);
		if (sort === "created-ascending") return publishedTime(a) - publishedTime(b);
		return a.name.localeCompare(b.name);
	});
}
