from pathlib import PurePosixPath
from urllib.parse import urlparse

from app.demo_products import DEMO_CATALOG_IMAGE_PATHS

DEMO_CATALOG_IMAGE_CACHE_VERSION = "2"

LOCAL_ANIMAL_MASCOT_IMAGES = {
    "images/mascots/animal/bear.png",
    "images/mascots/animal/bunny.png",
    "images/mascots/animal/cat.png",
    "images/mascots/animal/dog.png",
    "images/mascots/animal/fox.png",
    "images/mascots/animal/panda.png",
    "images/mascots/animal/penguin.png",
    "images/mascots/animal/puppy.png",
}
ANIMAL_MASCOT_IMAGE_ALIASES = {
    "maker-bear.jpg": "/images/mascots/animal/bear.png",
    "maker-bunny.jpg": "/images/mascots/animal/bunny.png",
    "maker-cat.jpg": "/images/mascots/animal/cat.png",
    "maker-chick.jpg": "/images/mascots/animal/puppy.png",
    "maker-dog.jpg": "/images/mascots/animal/dog.png",
    "maker-penguin.jpg": "/images/mascots/animal/penguin.png",
    "maker-pink-bunny.jpg": "/images/mascots/animal/bunny.png",
    "ponyo-11.png": "/images/mascots/animal/cat.png",
    "ponyo-12.png": "/images/mascots/animal/panda.png",
}

def storefront_image_url(value: str | None) -> str:
    """Resolve catalog images to Ponyo-hosted static assets, never a vendor CDN."""
    path = PurePosixPath(urlparse(value or "").path)
    relative_path = path.as_posix().lstrip("/")
    if relative_path in DEMO_CATALOG_IMAGE_PATHS:
        return f"/{relative_path}?v={DEMO_CATALOG_IMAGE_CACHE_VERSION}"
    if relative_path in LOCAL_ANIMAL_MASCOT_IMAGES:
        return f"/{relative_path}"
    filename = path.name
    if filename in ANIMAL_MASCOT_IMAGE_ALIASES:
        return ANIMAL_MASCOT_IMAGE_ALIASES[filename]
    return "/images/ponyo-plushies.png"
