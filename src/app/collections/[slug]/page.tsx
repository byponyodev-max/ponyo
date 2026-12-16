import { permanentRedirect, redirect } from "next/navigation";
import ShopPage from "@/app/shop/page";

type Query = Record<string, string | string[] | undefined>;

const categoryAliases: Record<string, string> = {
  "plush-toys": "plush",
  "collectible-plush": "plush",
  "character-plush": "plush",
  oversized: "giant",
  "giant-plush": "giant",
  "oversized-soft-objects": "home",
  cushions: "home",
  "designer-cushions": "home",
  "character-pillows": "home",
  "soft-furniture": "home",
  chairs: "home",
  beds: "home",
  seating: "home",
  "wall-decor": "home",
  "domina-xl": "giant",
  "ponyo-xl": "giant",
  "soft-home": "home",
};

const animalSlugs = new Set(["bears", "bunnies", "cats", "dogs", "foxes", "pandas", "penguins", "puppies"]);

function queryString(query: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((entry) => params.append(key, entry));
    else if (value !== undefined) params.set(key, value);
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

export default async function CollectionAliasPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Query> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  if (query.view === "wishlist") redirect("/wishlist");
  if (slug === "frontpage" || slug === "collectibles") redirect("/collections");
  if (slug === "rare-finds") redirect(`/collections/all${queryString(query)}`);
  const categoryAlias = categoryAliases[slug];
  if (categoryAlias) permanentRedirect(`/collections/${categoryAlias}${queryString(query)}`);
  if (animalSlugs.has(slug)) {
    const params = new URLSearchParams(queryString(query).slice(1));
    params.set("animal", slug === "puppies" ? "dogs" : slug);
    permanentRedirect(`/collections/all?${params.toString()}`);
  }
  if (slug === "characters") permanentRedirect(`/collections/all${queryString(query)}`);
  return ShopPage({
    searchParams: Promise.resolve({ ...query, category: slug === "all" ? query.category : slug }),
    action: `/collections/${slug}`,
    showAllCollectionJellyfish: slug === "all",
  });
}
