import json
import re
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class ProductCategoryDefinition:
    slug: str
    name: str
    parent_slug: str | None = None


PRODUCT_CATEGORY_DEFINITIONS = (
    ProductCategoryDefinition("plush", "Plush"),
    ProductCategoryDefinition("giant", "Ponyo XL"),
    ProductCategoryDefinition("home", "Home"),
)

PRODUCT_CATEGORY_SLUGS = frozenset(category.slug for category in PRODUCT_CATEGORY_DEFINITIONS)


def _normalized_tags(tags: Any) -> set[str]:
    if isinstance(tags, str):
        try:
            tags = json.loads(tags)
        except json.JSONDecodeError:
            tags = [tags]
    return {str(tag).strip().lower() for tag in tags or []}


def product_category_slug(
    *,
    name: str,
    category_name: str,
    product_type: str | None,
    tags: Any,
    size_tier: str | None,
) -> str:
    text = " ".join((name, category_name, product_type or "", size_tier or "")).lower()
    tag_set = _normalized_tags(tags)
    if "home" in tag_set or re.search(
        r"\b(?:home|cushions?|pillows?|chairs?|beds?|seating|furniture|wall|decor|rug|lamp|shelf|vase|mirror|table|cabinet|throw)\b",
        text,
    ):
        return "home"
    if (
        (size_tier or "").lower() in {"xl", "giant"}
        or "giant" in tag_set
        or "domina-xl" in tag_set
        or re.search(r"\b(?:xl|giant|oversized)\b", text)
    ):
        return "giant"
    return "plush"
