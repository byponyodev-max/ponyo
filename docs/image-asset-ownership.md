# Image asset ownership

Keep demo product photos separate from site imagery so replacing demo products cannot remove UI or brand assets.

- `public/images/catalog/demo-seed/` contains only the fictional demo catalog's product photos. Product slugs in `backend/app/demo_products.json` generate the corresponding `.webp` paths. Remove this folder only when retiring the demo catalog, after confirming no live records still use those URLs.
- `public/images/mascots/` contains UI mascot imagery, such as the newsletter penguin. Keep these files independently from product catalog cleanup.
- Legacy catalog and lineup paths are not served as catalog media. Unknown product images fall back to `/images/ponyo-plushies.png`.
- Other files under `public/images/` are shared site, navigation, hero, category, or fallback assets. Preserve them during demo catalog cleanup; audit their references separately before removing any.
