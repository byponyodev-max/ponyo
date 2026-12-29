import hashlib
import json
import re
from datetime import date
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
    "rug": ("Wall & Decor", "Rug", "rug"),
    "wall-hanging": ("Wall & Decor", "Wall Hanging", "wall_hanging"),
    "wall-art": ("Wall & Decor", "Home Decor", "wall_art"),
    "lamp": ("Wall & Decor", "Home Decor", "lighting"),
    "clock": ("Wall & Decor", "Home Decor", "clock"),
    "shelf": ("Soft Furniture", "Home Decor", "shelf"),
    "mirror": ("Wall & Decor", "Home Decor", "mirror"),
    "vase": ("Wall & Decor", "Home Decor", "vase"),
    "diffuser": ("Wall & Decor", "Home Decor", "diffuser"),
    "storage": ("Soft Furniture", "Home Decor", "storage"),
    "table": ("Soft Furniture", "Home Decor", "table"),
    "cabinet": ("Soft Furniture", "Home Decor", "cabinet"),
}
_MATERIALS = {
    "plush": "Soft polyester plush; polyester fiber fill; stitched details.",
    "giant": "Soft polyester plush; polyester fiber fill; stitched details.",
    "cushion": "Soft polyester fabric; plush filling; stitched details.",
    "textile": "Soft polyester fabric with a finished edge.",
    "furniture": "Upholstery fabric with cushioned filling.",
    "shelf": "Engineered wood with a water-based finish and metal hardware.",
    "rug": "Polyester pile with a non-slip backing.",
    "wall_hanging": "Cotton fabric with embroidered details and a wooden dowel.",
    "wall_art": "Printed paper artwork with a lightweight wood frame.",
    "lighting": "Metal frame with an acrylic or fabric shade.",
    "clock": "Wood composite face with a quartz movement.",
    "mirror": "Glass mirror with an engineered wood frame.",
    "vase": "Glazed ceramic.",
    "diffuser": "Glass bottle, fragrance oil, and natural reed sticks.",
    "storage": "Polyester fabric with an internal support frame.",
    "table": "Engineered wood with a water-based finish and metal hardware.",
    "cabinet": "Engineered wood with a water-based finish and metal hardware.",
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


def _centimeters(value: str) -> int:
    match = re.search(r"\d+", value)
    if match is None:
        raise ValueError(f"Demo product dimensions must contain a measurement: {value!r}")
    return int(match.group())


def _dimensions(group: str, kind: str, name: str, value: str) -> str:
    size = _centimeters(value)
    if group in {"plush", "giant"}:
        return f"Height {size} × Width {round(size * 0.62)} × Depth {round(size * 0.48)} cm"
    if kind == "cushion":
        return f"Width {size} × Height {size} × Depth {max(8, round(size * 0.28))} cm"
    if kind == "throw":
        return f"Width {size} × Length {round(size * 1.15)} cm"
    if kind == "rug":
        return f"Width {size} × Length {round(size * (0.67 if 'oval' in name.lower() else 0.9))} cm"
    if kind in {"wall-hanging", "wall-art"}:
        return f"Width {size} × Height {round(size * 1.2)} cm"
    if kind == "lamp":
        return f"Height {size} × Diameter {round(size * 0.58)} cm"
    if kind == "clock":
        return f"Diameter {size} cm"
    if kind == "mirror":
        return f"Height {size} × Width {round(size * 0.75)} cm"
    if kind == "vase":
        return f"Height {size} × Diameter {round(size * 0.5)} cm"
    if kind == "diffuser":
        return f"Height {size} × Diameter {max(6, round(size * 0.32))} cm"
    if kind == "storage":
        return f"Height {size} × Width {round(size * 0.9)} × Depth {round(size * 0.9)} cm"
    if kind == "shelf":
        return f"Height {size} × Width {round(size * 1.6)} × Depth {round(size * 0.5)} cm"
    if kind == "table":
        return f"Width {size} × Height {round(size * 0.55)} × Depth {round(size * 0.7)} cm"
    if kind == "cabinet":
        return f"Height {size} × Width {round(size * 0.75)} × Depth {round(size * 0.4)} cm"
    if kind == "seating":
        if "sofa" in name.lower():
            return f"Width {size} × Height {round(size * 0.62)} × Depth {round(size * 0.68)} cm"
        if any(word in name.lower() for word in ("pouf", "ottoman", "stool")):
            return f"Height {size} × Diameter {round(size * 1.15)} cm"
        if "floor seat" in name.lower():
            return f"Width {size} × Height {round(size * 0.45)} × Depth {round(size * 0.75)} cm"
        if "bean bag" in name.lower():
            return f"Height {size} × Width {round(size * 0.9)} × Depth {round(size * 0.9)} cm"
        return f"Height {size} × Width {round(size * 0.82)} × Depth {round(size * 0.82)} cm"
    return f"Height {size} × Width {round(size * 0.7)} × Depth {round(size * 0.5)} cm"


def _weight_grams(group: str, kind: str, name: str, value: str) -> int:
    size = _centimeters(value)
    if group == "plush":
        return 50 + size * 7
    if group == "giant":
        return size * 32
    if kind == "cushion":
        return 250 + size * 18
    if kind == "throw":
        return 450 + size * 7
    if kind == "rug":
        return 500 + size * 25
    if kind in {"wall-hanging", "wall-art"}:
        return 250 + size * 12
    if kind == "lamp":
        return 350 + size * 25
    if kind == "clock":
        return 300 + size * 20
    if kind == "mirror":
        return 700 + size * 45
    if kind == "vase":
        return 500 + size * 35
    if kind == "diffuser":
        return 200 + size * 15
    if kind == "storage":
        return 400 + size * 35
    if kind == "shelf":
        return 2500 + size * 60
    if kind == "table":
        return 3500 + size * 85
    if kind == "cabinet":
        return 6500 + size * 100
    if kind == "seating":
        if "sofa" in name.lower():
            return size * 140
        if "chair" in name.lower():
            return size * 105
        if "bean bag" in name.lower():
            return size * 70
        if "floor seat" in name.lower():
            return size * 45
        if any(word in name.lower() for word in ("pouf", "ottoman", "stool")):
            return size * 55
        return 1800 + size * 35
    return 300 + size * 15


def _edition_count(group: str, index: int) -> int:
    if group == "giant":
        return 60 + index % 8 * 10
    if group == "plush":
        return 240 + index % 10 * 20
    return 100 + index % 10 * 25


def _estimated_delivery_date(index: int) -> date:
    today = date.today()
    month_index = today.month - 1 + 3 + index % 4
    return date(today.year + month_index // 12, month_index % 12 + 1, 1)


def _product(group: str, row: list, index: int) -> dict:
    supplier_kind = group
    if group in {"plush", "giant"}:
        source_name, kind, color = row[:3]
        name = re.sub(r"\s+(?:XL|Giant)$", " Ponyo XL", source_name, flags=re.IGNORECASE)
        size = row[3] if group == "plush" else "XL"
        raw_dimensions = row[4] if group == "plush" else row[3]
        category, product_type = (
            ("Collectible Plush", "Plush") if group == "plush"
            else ("Ponyo XL", "Ponyo XL Plush")
        )
        tags = ["demo", group, kind]
    else:
        name, kind, color, size, raw_dimensions = row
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
        category = "Ponyo XL"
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
        "dimensions": _dimensions(group, kind, name, raw_dimensions),
        "supplier": f"{maker['name']} · {maker['location']}",
        "maker_slug": maker_slug,
        "shipping_countries": [_CATALOG["shipping_countries"][slug]],
        "image": image,
        "alt": alt,
        "stock": 2 + index % 7 if group == "giant" else 4 + index % 18,
        "color": color,
        "status": "Available",
        "materials": _MATERIALS[supplier_kind],
        "weight_grams": _weight_grams(group, kind, name, raw_dimensions),
        "edition_count": _edition_count(group, index),
        "estimated_delivery_date": _estimated_delivery_date(index),
    }


PRODUCTS = [
    _product(group, row, index)
    for group in ("plush", "giant", "home")
    for index, row in enumerate(_CATALOG[group])
]
DEMO_VARIANT_GROUPS = {
    "clover-frog": {
        "clover-frog-giant": {"Size": "XL"},
    },
    "honey-accent-chair": {
        "rose-lounge-chair": {"Color": "Pink"},
    },
}
PRODUCT_COLORS = {product["slug"]: product["color"] for product in PRODUCTS}
PRODUCT_STATUSES = {product["slug"]: product["status"] for product in PRODUCTS}
DEMO_CATALOG_IMAGE_PATHS = frozenset(
    product["image"].lstrip("/") for product in PRODUCTS
)
