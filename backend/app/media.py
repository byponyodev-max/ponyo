from pathlib import PurePosixPath
from urllib.parse import unquote, urlparse

from app.config import settings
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
    parsed = urlparse(value or "")
    path = PurePosixPath(parsed.path)
    relative_path = path.as_posix().lstrip("/")
    if relative_path in DEMO_CATALOG_IMAGE_PATHS:
        return f"/{relative_path}?v={DEMO_CATALOG_IMAGE_CACHE_VERSION}"
    if relative_path in LOCAL_ANIMAL_MASCOT_IMAGES:
        return f"/{relative_path}"
    storage_origin = urlparse(settings.supabase_url or "")
    if settings.supabase_url and parsed.scheme == storage_origin.scheme and parsed.netloc == storage_origin.netloc:
        public_bucket_prefix = f"/storage/v1/object/public/{settings.supabase_product_images_bucket}/"
        decoded_path = unquote(parsed.path)
        if decoded_path.startswith(public_bucket_prefix):
            object_path = PurePosixPath(decoded_path[len(public_bucket_prefix):])
            if (
                object_path.parts
                and object_path.parts[0] in {"supplier-submissions", "supplier-edited"}
                and ".." not in object_path.parts
                and object_path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
            ):
                return value
    filename = path.name
    if filename in ANIMAL_MASCOT_IMAGE_ALIASES:
        return ANIMAL_MASCOT_IMAGE_ALIASES[filename]
    return "/images/ponyo-plushies.png"
