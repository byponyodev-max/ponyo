import { animalFilters } from "@/lib/product-animals";

export type StoreNavigationLink = {
	id: string;
	key: string;
	title: string;
	href: string;
	image?: string;
};

export type StoreNavigationItem = StoreNavigationLink & {
	children?: StoreNavigationLink[];
};

export const STORE_NAVIGATION: StoreNavigationItem[] = [
	{ id: "new", key: "navigation.store.new", title: "New", href: "/collections/new-arrivals" },
	{ id: "explore-all", key: "navigation.store.explore_all", title: "Explore all", href: "/collections/all" },
	{
		id: "plush",
		key: "navigation.store.plush",
		title: "Plush",
		href: "/collections/plush",
		children: [
			{ id: "animals", key: "navigation.store.animals", title: "Animals", href: "/collections/plush?group=animals" },
			{ id: "characters", key: "navigation.store.characters", title: "Characters", href: "/collections/plush?group=characters" },
			{ id: "food-objects", key: "navigation.store.food_objects", title: "Food & objects", href: "/collections/plush?group=food-objects" },
		],
	},
	{ id: "ponyo-xl", key: "navigation.store.ponyo_xl", title: "Ponyo XL", href: "/collections/giant" },
	{
		id: "soft-home",
		key: "navigation.store.soft_home",
		title: "Soft home",
		href: "/collections/home",
		children: [
			{ id: "cushions", key: "navigation.store.cushions", title: "Cushions", href: "/collections/home?group=cushions" },
			{ id: "chairs-sofas", key: "navigation.store.chairs_sofas", title: "Chairs & sofas", href: "/collections/home?group=chairs-sofas" },
			{ id: "beds", key: "navigation.store.beds", title: "Beds", href: "/collections/home?group=beds" },
			{ id: "rugs", key: "navigation.store.rugs", title: "Rugs", href: "/collections/home?group=rugs" },
			{ id: "wall-pieces", key: "navigation.store.wall_pieces", title: "Wall pieces", href: "/collections/home?group=wall-pieces" },
		],
	},
	{
		id: "animals",
		key: "navigation.store.animals",
		title: "Animals",
		href: "/collections/all?group=animals",
		children: animalFilters.slice(1).map(({ name, key, slug, image }) => ({
			id: slug,
			key,
			title: name,
			href: `/collections/all?group=animals&animal=${slug}`,
			image,
		})),
	},
	{
		id: "makers",
		key: "navigation.store.makers",
		title: "Makers",
		href: "/makers",
		children: [
			{ id: "all-makers", key: "navigation.store.all_makers", title: "All makers", href: "/makers" },
			{ id: "featured-maker", key: "navigation.store.featured_maker", title: "Featured maker", href: "/makers?featured=true" },
			{ id: "made-to-order", key: "navigation.store.made_to_order", title: "Maker services", href: "/makers?made_to_order=true" },
		],
	},
	{
		id: "gifts",
		key: "navigation.store.gifts",
		title: "Gifts",
		href: "/collections/all?gift=occasion",
		children: [
			{ id: "by-price", key: "navigation.store.by_price", title: "By price", href: "/collections/all?sort_by=price-ascending" },
			{ id: "by-occasion", key: "navigation.store.by_occasion", title: "By occasion", href: "/collections/all?gift=occasion" },
		],
	},
];

function normalizeNavigationPath(path: string) {
	return path === "/collections/new-arrival" ? "/collections/new-arrivals" : path;
}

function matchesNavigationTarget(href: string, pathname: string, currentSearch: URLSearchParams) {
	const [targetPath, targetQuery = ""] = href.split("?", 2);
	const normalizedTargetPath = normalizeNavigationPath(targetPath);
	const normalizedPathname = normalizeNavigationPath(pathname);
	if (
		normalizedPathname !== normalizedTargetPath
		&& !normalizedPathname.startsWith(`${normalizedTargetPath}/`)
	) return false;

	const expected = new URLSearchParams(targetQuery);
	for (const [key, value] of expected) {
		if (currentSearch.get(key) !== value) return false;
	}
	return true;
}

export function isStoreNavigationLinkCurrent(href: string, pathname: string, search: string) {
	const currentSearch = new URLSearchParams(search);
	if (!matchesNavigationTarget(href, pathname, currentSearch)) return false;
	if (href.includes("?")) return true;

	const hasMatchingSpecificLink = STORE_NAVIGATION.some((item) => (
		[item, ...(item.children ?? [])].some((link) => (
			link.href.includes("?")
			&& matchesNavigationTarget(link.href, pathname, currentSearch)
		))
	));
	return !hasMatchingSpecificLink;
}

export function isStoreNavigationItemCurrent(
	item: { href: string; children?: readonly { href: string }[] },
	pathname: string,
	search: string,
) {
	return isStoreNavigationLinkCurrent(item.href, pathname, search)
		|| (item.children ?? []).some((child) => isStoreNavigationLinkCurrent(child.href, pathname, search));
}
