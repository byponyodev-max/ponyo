import type { Product } from "@/types/product";

export const animalFilters = [
  { name: "All animals", key: "shop.category.all", slug: "all", tags: [], image: undefined },
  { name: "Bears", key: "home.categories.bears", slug: "bears", tags: ["bear", "teddy"], image: "/images/mascots/animal/bear.png" },
  { name: "Bunnies", key: "home.categories.bunnies", slug: "bunnies", tags: ["bunny", "rabbit"], image: "/images/mascots/animal/bunny.png" },
  { name: "Cats", key: "home.categories.cats", slug: "cats", tags: ["cat", "kitten", "kitty"], image: "/images/mascots/animal/cat.png" },
  { name: "Dogs", key: "home.categories.dogs", slug: "dogs", tags: ["dog", "corgi", "puppy"], image: "/images/mascots/animal/dog.png" },
  { name: "Foxes", key: "home.categories.foxes", slug: "foxes", tags: ["fox"], image: "/images/mascots/animal/fox.png" },
  { name: "Pandas", key: "home.categories.pandas", slug: "pandas", tags: ["panda"], image: "/images/mascots/animal/panda.png" },
  { name: "Penguins", key: "home.categories.penguins", slug: "penguins", tags: ["penguin"], image: "/images/mascots/animal/penguin.png" },
  { name: "Puppies", key: "home.categories.puppies", slug: "puppies", tags: ["puppy"], image: "/images/mascots/animal/puppy.png" },
] as const;

export function matchesAnimal(product: Product, tags: readonly string[]) {
  const normalize = (value: string) => value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\bdogs\b/g, "dog")
    .replace(/\bfoxes\b/g, "fox")
    .replace(/\bcorgis\b/g, "corgi")
    .replace(/\bpuppies\b/g, "puppy")
    .replace(/\bbunnies\b/g, "bunny")
    .replace(/\bpenguins\b/g, "penguin")
    .replace(/\bkittens\b/g, "kitten")
    .replace(/\bteddies\b/g, "teddy");
  const productTags = new Set((product.tags ?? []).map(normalize));
  const details = normalize(`${product.categoryName} ${product.productType ?? ""} ${product.name} ${product.slug}`);
  const words = new Set(details.split(/\s+/));
  return tags.length === 0 || tags.some((tag) => productTags.has(tag) || words.has(tag));
}
