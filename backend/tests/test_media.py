from pathlib import Path

from app.config import settings
from app.media import storefront_image_url


def test_catalog_media_always_resolves_to_premier_local_assets():
    assert storefront_image_url("https://cdn.example.com/files/maker-bunny.jpg?v=123") == "/images/mascots/animal/bunny.png"
    assert storefront_image_url("/images/mascots/animal/panda.png") == "/images/mascots/animal/panda.png"
    assert storefront_image_url("/images/catalog/demo-seed/cloud-soft-bunny.webp") == (
        "/images/catalog/demo-seed/cloud-soft-bunny.webp?v=2"
    )


def test_unknown_external_media_uses_local_storefront_fallback():
    fallback = storefront_image_url("https://untrusted.example/image.jpg")
    assert fallback == "/images/ponyo-plushies.png"
    public = Path(__file__).resolve().parents[2] / "public"
    assert (public / fallback.lstrip("/")).is_file()
    assert storefront_image_url("/images/catalog/lineup/mochi-cloud.png") == "/images/ponyo-plushies.png"


def test_demo_catalog_images_get_a_new_cache_version():
    assert storefront_image_url("/images/catalog/demo-seed/cream-cabinet.webp") == (
        "/images/catalog/demo-seed/cream-cabinet.webp?v=2"
    )
    assert storefront_image_url("/images/catalog/demo-seed/boba-buddy.webp") == (
        "/images/catalog/demo-seed/boba-buddy.webp?v=2"
    )


def test_configured_supplier_product_images_are_allowed_but_other_storage_objects_are_not(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://storage.example.test")
    monkeypatch.setattr(settings, "supabase_product_images_bucket", "ponyo-product-images")
    allowed = "https://storage.example.test/storage/v1/object/public/ponyo-product-images/supplier-edited/product/cutout.png"
    assert storefront_image_url(allowed) == allowed
    assert storefront_image_url(
        "https://storage.example.test/storage/v1/object/public/ponyo-product-images/private/customer.png",
    ) == "/images/ponyo-plushies.png"
    assert storefront_image_url(
        "https://attacker.example/storage/v1/object/public/ponyo-product-images/supplier-edited/cutout.png",
    ) == "/images/ponyo-plushies.png"
