import hashlib
import json
import re
from pathlib import Path


_CATALOG = json.loads(Path(__file__).with_name("demo_products.json").read_text(encoding="utf-8"))
DEMO_MAKER_DATA = _CATALOG["makers"]
DEMO_MAKER_PROFILES = {
    slug: {
        "name": maker["name"],
        "maker_story": maker["maker_story"],
        "philosophy": maker["philosophy"],
        "process": maker["process"],
        "location": maker["location"],
        "specialties": maker["specialties"],
    }
    for slug, maker in DEMO_MAKER_DATA.items()
}

_HOME_TYPES = {
    "seating": ("Soft Furniture", "Seating", "furniture"),
    "cushion": ("Character Pillows", "Character Cushion", "cushion"),
    "throw": ("Cushions", "Throw Blanket", "textile"),
    "rug": ("Wall & Decor", "Rug", "decor"),
    "wall-hanging": ("Wall & Decor", "Wall Hanging", "decor"),
    "wall-art": ("Wall & Decor", "Home Decor", "decor"),
    "lamp": ("Wall & Decor", "Home Decor", "decor"),
    "clock": ("Wall & Decor", "Home Decor", "decor"),
    "shelf": ("Soft Furniture", "Home Decor", "furniture"),
    "mirror": ("Wall & Decor", "Home Decor", "decor"),
    "vase": ("Wall & Decor", "Home Decor", "decor"),
    "diffuser": ("Wall & Decor", "Home Decor", "decor"),
    "storage": ("Soft Furniture", "Home Decor", "furniture"),
    "table": ("Soft Furniture", "Home Decor", "furniture"),
    "cabinet": ("Soft Furniture", "Home Decor", "furniture"),
}
_MATERIALS = {
    "plush": "Soft polyester plush; polyester fiber fill; stitched details.",
    "giant": "Soft polyester plush; polyester fiber fill; stitched details.",
    "cushion": "Soft polyester fabric; plush filling; stitched details.",
    "textile": "Soft polyester fabric with a finished edge.",
    "furniture": "Upholstery fabric with cushioned filling.",
    "decor": None,
}


def _slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _maker_for(name: str) -> tuple[str, dict]:
    value = 7
    for character in _slug(name):
        value = (value * 31 + ord(character)) & 0xFFFFFFFF
    maker_slug = tuple(DEMO_MAKER_DATA)[value % len(DEMO_MAKER_DATA)]
    return maker_slug, DEMO_MAKER_DATA[maker_slug]


def _price(group: str, kind: str, index: int) -> int:
    if group == "plush":
        return 7200 + index % 8 * 1200
    if group == "giant":
        return 18000 + index % 8 * 2400
    if kind in {"seating", "shelf", "storage", "table", "cabinet"}:
        return 30000 + index % 8 * 6000
    if kind in {"cushion", "throw"}:
        return 4800 + index % 6 * 1200
    if kind == "rug":
        return 8400 + index % 5 * 1800
    return 6000 + index % 6 * 1800


def _description(group: str, name: str, kind: str) -> str:
    if group == "plush":
        return f"{name} is a soft character plush with a rounded shape and stitched details."
    if group == "giant":
        return f"{name} is an oversized plush companion made for cozy corners and big hugs."
    return f"{name} adds soft texture and a playful accent to everyday spaces."


def _product(group: str, row: list, index: int) -> dict:
    supplier_kind = group
    if group in {"plush", "giant"}:
        source_name, kind, color = row[:3]
        name = re.sub(r"\s+XL$", " Giant", source_name, flags=re.IGNORECASE)
        size = row[3] if group == "plush" else "Giant"
        dimensions = row[4] if group == "plush" else row[3]
        category, product_type = (
            ("Collectible Plush", "Plush") if group == "plush"
            else ("Giant Plush", "Giant Plush")
        )
        tags = ["demo", group, kind]
    else:
        name, kind, color, size, dimensions = row
        _, product_type, supplier_kind = _HOME_TYPES[kind]
        tags = ["demo", "home", kind]
        if kind == "cushion":
            tags.append("character")
        category = "Home"

    slug = _slug(source_name if group in {"plush", "giant"} else name)
    maker_slug, maker = _maker_for(source_name if group in {"plush", "giant"} else name)
    if group == "plush":
        category = "Plush"
    elif group == "giant":
        category = "Giant"
    image = f"/images/catalog/demo-seed/{slug}.webp"
    if group == "plush":
        alt = f"{name}, a {kind.replace('-', ' ')} plush shown on a white background."
    elif group == "giant":
        alt = f"{name}, an oversized plush companion shown on a white background."
    else:
        alt = f"{name}, a {kind.replace('-', ' ')} home accent shown on a white background."
    return {
        "slug": slug,
        "name": name,
        "description": _description(group, name, kind),
        "price": _price(group, kind, index),
        "category": category,
        "catalog_group": group,
        "type": product_type,
        "tags": tags,
        "size": size,
        "dimensions": dimensions,
        "supplier": f"{maker['name']} · {maker['location']}",
        "maker_slug": maker_slug,
        "shipping_countries": [_CATALOG["shipping_countries"][slug]],
        "image": image,
        "alt": alt,
        "stock": 2 + index % 7 if group == "giant" else 4 + index % 18,
        "color": color,
        "status": "Available",
        "materials": _MATERIALS[supplier_kind],
    }


PRODUCTS = [
    _product(group, row, index)
    for group in ("plush", "giant", "home")
    for index, row in enumerate(_CATALOG[group])
]
PRODUCT_COLORS = {product["slug"]: product["color"] for product in PRODUCTS}
PRODUCT_STATUSES = {product["slug"]: product["status"] for product in PRODUCTS}
DEMO_CATALOG_IMAGE_PATHS = frozenset(
    product["image"].lstrip("/") for product in PRODUCTS
)
