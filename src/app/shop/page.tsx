import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { SiteFrame } from "@/components/layout/site-frame";
import { ProductGrid } from "@/components/product/product-grid";
import { SortSelect } from "@/components/product/sort-select";
import { CatalogFilterPanel } from "@/components/product/catalog-filter-panel";
import { JellyfishArtwork } from "@/components/home/jellyfish-artwork";
import { getLocalizedProducts, getProductCategories } from "@/services/localized-products.server";
import { getProductCategorySlug, normalizeProductCategorySlug, orderProductCategories, productCategoryTranslationKey, selectBalancedNewArrivals } from "@/lib/product-categories";
import { parsePriceFilter } from "@/lib/price-filter";
import { animalFilters, matchesAnimal } from "@/lib/product-animals";
import { sortProductsByOption } from "@/lib/product-sort.mjs";
import { filterProductsByCountryAvailability, isProductAvailableForCountry } from "@/lib/product-shipping";
import { resolveRegionCountry } from "@/lib/localization-options";
import type { Product } from "@/types/product";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: t("shop.metadata.title"),
    description: t("shop.metadata.description"),
  };
}

type Query = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
const categoryKeys: Record<string, string> = {
  premium: "premium", "new-arrival": "new_arrivals", "new-arrivals": "new_arrivals",
  rare: "rare", "rare-finds": "rare", trending: "trending",
};
const collectionDescriptionKeys: Record<string, string> = {
  all: "shop.description.all",
  plush: "shop.description.plush",
  giant: "shop.description.ponyo_xl",
  home: "shop.description.home",
  "new-arrival": "shop.description.new_arrivals",
  "new-arrivals": "shop.description.new_arrivals",
  premium: "shop.description.premium",
};
const trendingHandles = new Set(["cherry-blossom-bunny", "mint-dino", "hoshi-cloud-bear", "better-days-panda", "bluebell-penguin", "haneul-bunny", "cloud-cat", "biscuit-bow-pup"]);

function matchesLegacyCollection(tags: string[] = [], type = "", category = "", slug = "") {
  const key = category.toLowerCase().replaceAll("_", "-");
  if (key === "trending") return trendingHandles.has(slug);
  const aliases: Record<string, string> = {
    premium: "premium", "domina-xl": "domina-xl", "giant-plush": "domina-xl",
    "new-arrival": "new-arrival", "new-arrivals": "new-arrival", bears: "bear", bunnies: "bunny", cats: "cat",
    pandas: "panda", puppies: "puppy", penguins: "penguin", characters: "character", "cute-characters": "character",
    collectibles: "collectible",
  };
  if (!key || key === "all") return true;
  const tag = aliases[key] ?? key;
  return tags.some((item) => item.toLowerCase() === tag) || type.toLowerCase() === tag;
}

function matchesCategory(product: Product, category: string) {
  if (!category || category === "all") return true;
  const canonicalCategory = normalizeProductCategorySlug(category);
  if (["plush", "giant", "home"].includes(canonicalCategory)) {
    return getProductCategorySlug(product) === canonicalCategory;
  }
  return matchesLegacyCollection(product.tags, product.productType, category, product.slug);
}

function matchesNavigationGroup(product: Product, group: string) {
  const searchable = `${product.name} ${product.productType ?? ""} ${(product.tags ?? []).join(" ")}`.toLowerCase();
  if (group === "animals") {
    const animalTags = animalFilters.slice(1).flatMap((animal) => animal.tags);
    return matchesAnimal(product, animalTags);
  }
  if (group === "characters") return /\bcharacter\b/.test(searchable);
  if (group === "food-objects") return /\b(food|object|objects)\b/.test(searchable);
  if (group === "cushions") return /cushion|pillow/.test(searchable);
  if (group === "chairs-sofas") return /chair|sofa|seating|furniture/.test(searchable);
  if (group === "beds") return /\bbed(s)?\b/.test(searchable);
  if (group === "rugs") return /rug|carpet/.test(searchable);
  if (group === "wall-pieces") return /wall|hanging|wall art/.test(searchable);
  return true;
}

function isOccasionGift(product: Product) {
  return (product.tags ?? []).some((tag) => /\b(gift|birthday|anniversary|holiday|new baby|housewarming|wedding|graduation|occasion)\b/i.test(tag));
}

const collectionImages: Record<string, string> = {
  all: "/images/collection-headers/all.jpg",
  plush: "/images/collection-headers/plush-header.jpg",
  giant: "/images/collection-headers/giant-header.jpg",
  home: "/images/collection-headers/home-header.jpg",
  "new-arrivals": "/images/collection-headers/new-discoveries-header.jpg",
};

function collectionImage(category: string) {
  const key = category === "new-arrival" ? "new-arrivals" : category;
  return collectionImages[key] ?? collectionImages.all;
}

export default async function ShopPage({ searchParams, action = "/collections/all", showAllCollectionJellyfish = false }: { searchParams: Promise<Query>; action?: string; showAllCollectionJellyfish?: boolean }) {
  const t = await getTranslations();
  const [query, cookieStore, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const country = resolveRegionCountry(
    cookieStore.get("ponyo-country")?.value,
    [requestHeaders.get("cf-ipcountry"), requestHeaders.get("x-vercel-ip-country")],
    requestHeaders.get("accept-language"),
  );
  const deliveryMode = first(query.delivery) === "unavailable" ? "unavailable" : "available";
  const requestedCategory = first(query.category) ?? first(query.collection) ?? "";
  const isNewArrivals = ["new-arrival", "new-arrivals"].includes(requestedCategory.toLowerCase());
  const normalizedCategory = normalizeProductCategorySlug(requestedCategory);
  const category = normalizedCategory === "all" ? "" : normalizedCategory;
  const search = (first(query.q) ?? "").trim();
  const minimum = parsePriceFilter(query.min ?? query["filter.v.price.gte"], 0);
  const maximum = parsePriceFilter(query.max ?? query["filter.v.price.lte"], Number.POSITIVE_INFINITY);
  const requestedAnimal = first(query.animal) ?? "";
  const animal = requestedAnimal === "puppies" ? "dogs" : requestedAnimal;
  const group = first(query.group) ?? "";
  const gift = first(query.gift) ?? "";
  const productType = (first(query.type) ?? "").trim();
  const requestedSize = first(query.size) ?? first(query["filter.p.m.ponyo.size_tier"]) ?? "";
  const size = category === "giant" ? "" : requestedSize.toLowerCase() === "xl" ? "Giant" : requestedSize;
  const availability = first(query["filter.v.availability"]) ?? "";
  const sort = first(query.sort_by) ?? (isNewArrivals ? "created-descending" : "best-selling");
  const productQuery = isNewArrivals
    ? "sort=newest&limit=100"
    : search ? new URLSearchParams({ q: search, limit: "100" }).toString() : "";
  const localizedSize = (value: string) => {
    const key = value.toLowerCase();
    return ["small", "medium", "large", "giant"].includes(key) ? t(`shop.size.${key}`) : value;
  };
  const selectedAnimal = animalFilters.find((filter) => filter.slug === animal);
  const [products, categoryData] = await Promise.all([getLocalizedProducts(productQuery), getProductCategories()]);
  const categories = orderProductCategories(categoryData);
  const filtered = filterProductsByCountryAvailability(products, country, deliveryMode).filter((product) => {
    const haystack = `${product.name} ${product.description} ${product.productType ?? ""} ${(product.tags ?? []).join(" ")}`.toLowerCase();
    const productSize = (product.sizeTier ?? product.size ?? "").toLowerCase();
    const sizeMatches = !size || productSize.startsWith(size.toLowerCase());
    return (isNewArrivals || matchesCategory(product, category))
      && (!group || matchesNavigationGroup(product, group))
      && (!gift || gift !== "occasion" || isOccasionGift(product))
      && (!productType || (product.productType ?? "").trim().toLowerCase() === productType.toLowerCase())
      && (!search || haystack.includes(search.toLowerCase()))
      && product.priceAmount >= minimum && product.priceAmount <= maximum
      && (!animal || (selectedAnimal !== undefined && matchesAnimal(product, selectedAnimal.tags)))
      && sizeMatches && (!availability || availability !== "1" || isProductAvailableForCountry(product, country));
  });
  const arrivalProducts = isNewArrivals ? selectBalancedNewArrivals(filtered, 20) : filtered;
  const sorted = sortProductsByOption(arrivalProducts, sort, search, trendingHandles);
  const selectedCategory = categories.find((item) => item.slug === category);
  const categoryKey = categoryKeys[category];
  const heading = deliveryMode === "unavailable" && !search && !category
    ? t("collections.delivery_unavailable.title")
    : search
    ? t("shop.heading.search", { query: search })
    : selectedCategory
      ? (t.has(productCategoryTranslationKey(selectedCategory.slug))
        ? t(productCategoryTranslationKey(selectedCategory.slug))
        : selectedCategory.name)
      : categoryKey
      ? t(`shop.category.${categoryKey}`)
      : category
        ? category.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
        : t("shop.heading.all");
  const description = deliveryMode === "unavailable" && !search && !category
    ? t("collections.delivery_unavailable.all_description")
    : t(collectionDescriptionKeys[category || "all"] ?? "shop.description.default");
  const filterUrl = (removedKeys: string[] = []) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (removedKeys.includes(key) || key === "page") continue;
      if (category === "giant" && ["size", "filter.p.m.ponyo.size_tier"].includes(key)) continue;
      const entry = first(value);
      if (entry !== undefined) params.set(key, entry);
    }
    if (category) params.set("category", category);
    const suffix = params.toString();
    return `/collections/all${suffix ? `?${suffix}` : ""}`;
  };
  const clearFiltersUrl = filterUrl(["animal", "group", "gift", "type", "size", "filter.p.m.ponyo.size_tier", "filter.v.availability", "min", "max", "filter.v.price.gte", "filter.v.price.lte"]);
  const preservedQuery = Object.fromEntries(Object.entries(query).flatMap(([key, value]) => {
    if (["category", "collection", "animal", "size", "filter.p.m.ponyo.size_tier", "filter.v.availability", "min", "max", "filter.v.price.gte", "filter.v.price.lte", "sort_by", "page"].includes(key)) return [];
    const entry = first(value);
    return entry === undefined ? [] : [[key, entry]];
  }));
  const activeFilters = [
    ...(animal ? [{ label: selectedAnimal && t.has(selectedAnimal.key) ? t(selectedAnimal.key) : selectedAnimal?.name ?? animal, remove: filterUrl(["animal"]) }] : []),
    ...(group ? [{
      label: t.has(`navigation.store.${group.replaceAll("-", "_")}`)
        ? t(`navigation.store.${group.replaceAll("-", "_")}`)
        : group.replaceAll("-", " "),
      remove: filterUrl(["group"]),
    }] : []),
    ...(gift === "occasion" ? [{
      label: t.has("navigation.store.by_occasion") ? t("navigation.store.by_occasion") : "By occasion",
      remove: filterUrl(["gift"]),
    }] : []),
    ...(productType ? [{ label: productType, remove: filterUrl(["type"]) }] : []),
    ...(size ? [{ label: t("shop.filter.size_value", { size: localizedSize(size) }), remove: filterUrl(["size", "filter.p.m.ponyo.size_tier"]) }] : []),
    ...(availability ? [{ label: t("shop.filter.in_stock"), remove: filterUrl(["filter.v.availability"]) }] : []),
    ...(minimum ? [{ label: t("shop.filter.price_from", { amount: `¥${minimum.toLocaleString("en-US")}` }), remove: filterUrl(["min", "filter.v.price.gte"]) }] : []),
    ...(Number.isFinite(maximum) ? [{ label: t("shop.filter.price_to", { amount: `¥${maximum.toLocaleString("en-US")}` }), remove: filterUrl(["max", "filter.v.price.lte"]) }] : []),
  ];
  const categoryLabel = (item: (typeof categories)[number]) => {
    const key = productCategoryTranslationKey(item.slug);
    return t.has(key) ? t(key) : item.name;
  };
  const filterCategories = categories.map((item) => {
    const parent = categories.find((candidate) => candidate.id === item.parentId);
    return {
      title: categoryLabel(item),
      key: item.slug.replaceAll("-", "_"),
      slug: item.slug,
      parentTitle: parent ? categoryLabel(parent) : undefined,
    };
  });
  return (
    <SiteFrame className={`store-page collection-page${showAllCollectionJellyfish ? " collection-page--all-with-jellyfish" : ""}`}>
      {showAllCollectionJellyfish && <div className="collection-all-jellyfish-field" aria-hidden="true">
        <span className="collection-all-jellyfish-floater collection-all-jellyfish-floater--one"><JellyfishArtwork id="collection-all-jellyfish-one" tone="cream" direction={1} /></span>
        <span className="collection-all-jellyfish-floater collection-all-jellyfish-floater--two"><JellyfishArtwork id="collection-all-jellyfish-two" tone="cream" direction={-1} /></span>
        <span className="collection-all-jellyfish-floater collection-all-jellyfish-floater--three"><JellyfishArtwork id="collection-all-jellyfish-three" tone="cream" direction={1} /></span>
      </div>}
      <header className={`collection-heading collection-tone-${category || "all"}`}>
        <span className="collection-heading-eyebrow"><span aria-hidden="true">✦</span>PONYO · {t("home.footer.explore")}</span>
        <div className="collection-heading-copy">
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        <div className="collection-heading-image"><Image src={collectionImage(category)} alt="" fill sizes="(max-width: 700px) 100vw, 45vw" priority /><span className="collection-heading-image-stamp" aria-hidden="true"><span>✦</span><strong>PONYO</strong><small>{t("home.footer.explore")}</small></span></div>
      </header>
      <div className="collection-layout">
        <section className="collection-products" aria-label={t("shop.filter.products_aria")}>
          <div className="collection-toolbar">
            <CatalogFilterPanel categories={filterCategories} category={category} animal={animal} size={size} minimum={minimum} maximum={maximum} availability={availability} preservedQuery={preservedQuery} clearHref={clearFiltersUrl} />
            <span className="collection-count">{t("shop.count.products", { count: sorted.length })}</span>
            <SortSelect value={sort} category={category} search={search} action={action} preservedFilters={{ ...(animal ? { animal } : {}), ...(productType ? { type: productType } : {}), ...(minimum ? { min: String(minimum) } : {}), ...(Number.isFinite(maximum) ? { max: String(maximum) } : {}), ...(size ? { size } : {}), ...(availability ? { "filter.v.availability": availability } : {}), ...(deliveryMode === "unavailable" ? { delivery: deliveryMode } : {}) }} />
          </div>
          {activeFilters.length > 0 && <div className="active-filter-chips" aria-label={t("shop.filter.active_aria")}>{activeFilters.map((filter) => <Link href={filter.remove} key={filter.label} aria-label={t("shop.filter.remove", { label: filter.label })}>{filter.label}<span aria-hidden="true">×</span></Link>)}<Link href={clearFiltersUrl} className="clear-all-filters">{t("shop.filter.clear_all")}</Link></div>}
          <p className="mobile-product-count">{t("shop.count.products", { count: sorted.length })}</p>
          {sorted.length > 0 && <ProductGrid products={sorted} fillSlots fillColumns={[2, 3, 6, 6]} />}
          {sorted.length === 0 && <div className="empty-collection"><strong>{t("shop.empty.title")}</strong><p>{t("shop.empty.description")}</p><Link className="shop-button shop-button-orange" href="/collections/all">{t("shop.empty.cta")}</Link></div>}
        </section>
      </div>
    </SiteFrame>
  );
}
