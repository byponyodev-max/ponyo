"""Public image storage for approved supplier product submissions."""

import logging
from io import BytesIO
from urllib.parse import quote, unquote, urlsplit
from uuid import UUID, uuid4

import httpx
from PIL import Image, UnidentifiedImageError

from app.config import settings

logger = logging.getLogger(__name__)
PRODUCT_IMAGE_PREFIX = "supplier-submissions"
EDITED_PRODUCT_IMAGE_PREFIX = "supplier-edited"
MAX_PRODUCT_CUTOUT_BYTES = 10 * 1024 * 1024


class ProductImageStorageError(Exception):
    pass


def _configuration() -> tuple[str, str, str]:
    if not settings.product_image_storage_configured:
        raise ProductImageStorageError("Product image storage is not configured.")
    return (
        (settings.supabase_url or "").rstrip("/"),
        settings.supabase_product_images_bucket,
        settings.supabase_service_role_key.get_secret_value(),
    )


def public_product_image_url(path: str) -> str:
    base_url, bucket, _ = _configuration()
    if not any(path.startswith(f"{prefix}/") for prefix in (PRODUCT_IMAGE_PREFIX, EDITED_PRODUCT_IMAGE_PREFIX)) or ".." in path.split("/"):
        raise ProductImageStorageError("Invalid product image reference.")
    return (
        f"{base_url}/storage/v1/object/public/{quote(bucket, safe='')}/"
        f"{quote(path, safe='/')}"
    )


def edited_product_image_path(public_url: str) -> str | None:
    base_url, bucket, _ = _configuration()
    parsed_url = urlsplit(public_url)
    parsed_base = urlsplit(base_url)
    prefix = f"/storage/v1/object/public/{quote(bucket, safe='')}/"
    if parsed_url.scheme != parsed_base.scheme or parsed_url.netloc != parsed_base.netloc or not parsed_url.path.startswith(prefix):
        return None
    path = unquote(parsed_url.path.split(prefix, 1)[1])
    return path if path.startswith(f"{EDITED_PRODUCT_IMAGE_PREFIX}/") and ".." not in path.split("/") else None


def validate_transparent_product_png(content: bytes) -> bytes:
    if not content or len(content) > MAX_PRODUCT_CUTOUT_BYTES:
        raise ValueError("Choose a PNG file up to 10 MB.")
    try:
        with Image.open(BytesIO(content)) as image:
            if image.format != "PNG":
                raise ValueError("The primary product image must be a PNG.")
            if image.width > 6000 or image.height > 6000 or image.width * image.height > 36_000_000:
                raise ValueError("The primary image dimensions must be 6000 × 6000 px or smaller.")
            image.load()
            rgba = image.convert("RGBA")
            alpha_min, alpha_max = rgba.getchannel("A").getextrema()
            if alpha_min == 255:
                raise ValueError("The PNG must contain transparent pixels around the product.")
            if alpha_max == 0:
                raise ValueError("The transparent PNG must contain visible product pixels.")
            output = BytesIO()
            rgba.save(output, format="PNG", optimize=True)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise ValueError("The selected file is not a valid PNG image.") from error
    normalized = output.getvalue()
    if len(normalized) > MAX_PRODUCT_CUTOUT_BYTES:
        raise ValueError("The optimized primary image exceeds 10 MB.")
    return normalized


async def upload_product_card_image(product_id: UUID, content: bytes) -> str:
    base_url, bucket, service_key = _configuration()
    path = f"{EDITED_PRODUCT_IMAGE_PREFIX}/{product_id}/{uuid4()}.png"
    headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        try:
            response = await client.post(
                f"{base_url}/storage/v1/object/{quote(bucket, safe='')}/{quote(path, safe='/')}",
                headers={**headers, "Content-Type": "image/png", "x-upsert": "false"},
                content=content,
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise ProductImageStorageError("Product image storage could not save the transparent product image.") from error
    return path


async def upload_product_images(submission_id: UUID, images: list[bytes]) -> list[str]:
    base_url, bucket, service_key = _configuration()
    paths = [f"{PRODUCT_IMAGE_PREFIX}/{submission_id}/{uuid4()}.jpg" for _ in images]
    headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}
    attempted: list[str] = []
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        try:
            for path, content in zip(paths, images, strict=True):
                attempted.append(path)
                response = await client.post(
                    f"{base_url}/storage/v1/object/{quote(bucket, safe='')}/{quote(path, safe='/')}",
                    headers={**headers, "Content-Type": "image/jpeg", "x-upsert": "false"},
                    content=content,
                )
                response.raise_for_status()
        except httpx.HTTPError as error:
            if attempted:
                try:
                    cleanup = await client.request(
                        "DELETE",
                        f"{base_url}/storage/v1/object/{quote(bucket, safe='')}",
                        headers={**headers, "Content-Type": "application/json"},
                        json={"prefixes": attempted},
                    )
                    cleanup.raise_for_status()
                except httpx.HTTPError as cleanup_error:
                    logger.warning("Product image cleanup failed (error_type=%s).", type(cleanup_error).__name__)
            raise ProductImageStorageError("Product image storage could not save the submission images.") from error
    return paths


async def delete_product_images(paths: list[str]) -> None:
    if not paths:
        return
    base_url, bucket, service_key = _configuration()
    if any(
        not any(path.startswith(f"{prefix}/") for prefix in (PRODUCT_IMAGE_PREFIX, EDITED_PRODUCT_IMAGE_PREFIX))
        or ".." in path.split("/")
        for path in paths
    ):
        raise ProductImageStorageError("Invalid product image reference.")
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        try:
            response = await client.request(
                "DELETE",
                f"{base_url}/storage/v1/object/{quote(bucket, safe='')}",
                headers={"apikey": service_key, "Authorization": f"Bearer {service_key}", "Content-Type": "application/json"},
                json={"prefixes": paths},
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise ProductImageStorageError("Product image storage could not remove unused images.") from error
