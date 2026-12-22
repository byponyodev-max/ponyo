from io import BytesIO
from uuid import UUID

import pytest
from PIL import Image
from pydantic import SecretStr, ValidationError
from sqlalchemy import select
from sqlalchemy import select

from app.config import settings
from app.models import (
    Brand,
    Customer,
    MakerApplication,
    MakerOnboarding,
    Product,
    ProductCategory,
    ProductVariant,
    Supplier,
    SupplierAccount,
    SupplierInventory,
    SupplierOffer,
    SupplierProductSubmission,
)
from app.product_image_storage import validate_transparent_product_png
from app.schemas import SupplierProductSubmissionCreate
from test_api import add_product, csrf_token, seed_customer_session, test_client

pytestmark = pytest.mark.asyncio


async def test_supplier_size_tier_uses_only_the_four_canonical_values():
    payload = {
        "categoryId": UUID("00000000-0000-0000-0000-000000000001"),
        "name": "Pocket Moon Plush",
        "description": "A small handmade plush for collectors and thoughtful gifts.",
        "materials": "Cotton and recycled filling",
        "currency": "JPY",
        "costAmount": 1000,
        "productionCapacity": 12,
        "minimumOrderQuantity": 2,
        "leadTimeDays": 14,
    }
    for size_tier in ("Small", "Medium", "Large", "XL"):
        assert SupplierProductSubmissionCreate(**payload, sizeTier=size_tier).sizeTier == size_tier
    assert SupplierProductSubmissionCreate(**payload, sizeTier="").sizeTier is None
    with pytest.raises(ValidationError):
        SupplierProductSubmissionCreate(**payload, sizeTier="Giant")


async def create_supplier_listing(client, factory):
    customer_id = await seed_customer_session(client, factory, email="catalog-supplier@example.com")
    product_id, variant_id = await add_product(
        factory, slug="approved-supplier-plush", stock=0, price=1500,
    )
    async with factory() as db:
        customer = await db.get(Customer, customer_id)
        customer.role = "supplier"
        supplier = Supplier(code="CATALOG-SUPPLIER", name="Catalog Studio", active=True)
        db.add(supplier)
        await db.flush()
        db.add(SupplierAccount(customer_id=customer_id, supplier_id=supplier.id))
        offer = SupplierOffer(
            supplier_id=supplier.id,
            variant_id=variant_id,
            supplier_sku="CAT-SKU-1",
            cost_amount=600,
            currency="JPY",
            minimum_order_quantity=1,
            lead_time_days=4,
            is_primary=True,
            active=True,
        )
        db.add(offer)
        await db.flush()
        inventory = SupplierInventory(offer_id=offer.id, on_hand=0, reserved=0)
        db.add(inventory)
        await db.commit()
        offer_id = offer.id
        supplier_id = supplier.id

    response = await client.post(
        "/v1/supplier-auth/login",
        json={"email": "catalog-supplier@example.com", "password": "valid-password-123"},
        headers={"X-CSRF-Token": await csrf_token(client)},
    )
    assert response.status_code == 200, response.text
    return product_id, variant_id, offer_id, supplier_id


async def supplier_update(client, offer_id, body):
    return await client.patch(
        f"/v1/supplier-catalog/offers/{offer_id}",
        json=body,
        headers={"X-CSRF-Token": await csrf_token(client)},
    )


async def test_supplier_offer_updates_are_persisted_and_refresh_storefront_availability(test_client):
    client, factory = test_client
    product_id, variant_id, offer_id, _ = await create_supplier_listing(client, factory)

    before = await client.get(f"/v1/products/{product_id}")
    assert before.status_code == 200
    assert before.json()["data"]["availability"] == "unavailable"

    listings = await client.get("/v1/supplier-catalog/offers")
    assert listings.status_code == 200
    assert len(listings.json()["data"]) == 1
    assert listings.json()["data"][0]["retailPriceAmount"] == 1500

    response = await supplier_update(client, offer_id, {
        "productionCapacity": 8,
        "costAmount": 725,
        "minimumOrderQuantity": 2,
        "leadTimeDays": 3,
    })
    assert response.status_code == 200, response.text
    assert response.json()["data"]["availableQuantity"] == 0
    assert response.json()["data"]["retailPriceAmount"] == 1500
    assert response.json()["data"]["pendingChange"]["productionCapacity"] == 8

    async with factory() as db:
        offer = await db.get(SupplierOffer, offer_id)
        inventory = await db.scalar(
            select(SupplierInventory).where(SupplierInventory.offer_id == offer_id),
        )
        variant = await db.get(ProductVariant, variant_id)
        assert (offer.cost_amount, offer.minimum_order_quantity, offer.lead_time_days) == (600, 1, 4)
        assert inventory.on_hand == 0
        assert inventory.reserved == 0
        assert inventory.last_synced_at is None
        assert variant.stock_quantity == 0

    client.cookies.clear()
    admin_id = await seed_customer_session(client, factory, email="catalog-admin@example.com")
    async with factory() as db:
        admin = await db.get(Customer, admin_id)
        admin.role = "admin"
        await db.commit()
    queued = await client.get("/v1/admin/supplier-offer-changes")
    assert queued.status_code == 200
    assert len(queued.json()["data"]) == 1
    change_id = queued.json()["data"][0]["id"]
    approved = await client.post(
        f"/v1/admin/supplier-offer-changes/{change_id}/decision",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"decision": "approve", "isPrimary": True},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["current"]["retailPriceAmount"] == 870

    after = await client.get(f"/v1/products/{product_id}")
    assert after.status_code == 200
    assert after.json()["data"]["availability"] == "available"
    assert after.json()["data"]["priceAmount"] == 870
    assert "costAmount" not in after.json()["data"]


async def test_supplier_catalog_is_supplier_scoped_and_protects_reserved_stock(test_client):
    client, factory = test_client
    _, _, owned_offer_id, _ = await create_supplier_listing(client, factory)
    async with factory() as db:
        owned_offer = await db.get(SupplierOffer, owned_offer_id)
        other_supplier = Supplier(code="OTHER-CATALOG-SUPPLIER", name="Other Studio", active=True)
        db.add(other_supplier)
        await db.flush()
        other_offer = SupplierOffer(
            supplier_id=other_supplier.id,
            variant_id=owned_offer.variant_id,
            supplier_sku="OTHER-SKU-1",
            cost_amount=500,
            currency="JPY",
            minimum_order_quantity=1,
            lead_time_days=2,
            active=True,
        )
        db.add(other_offer)
        await db.flush()
        db.add(SupplierInventory(offer_id=other_offer.id, on_hand=10, reserved=0))
        owned_inventory = await db.scalar(
            select(SupplierInventory).where(
                SupplierInventory.offer_id == owned_offer_id,
            ),
        )
        owned_inventory.on_hand = 5
        owned_inventory.reserved = 2
        other_offer_id = other_offer.id
        await db.commit()

    listings = await client.get("/v1/supplier-catalog/offers")
    assert [row["offerId"] for row in listings.json()["data"]] == [str(owned_offer_id)]
    assert (await supplier_update(client, other_offer_id, {
        "productionCapacity": 10,
        "costAmount": 500,
        "minimumOrderQuantity": 1,
        "leadTimeDays": 2,
    })).status_code == 404

    conflict = await supplier_update(client, owned_offer_id, {
        "productionCapacity": 1,
        "costAmount": 700,
        "minimumOrderQuantity": 1,
        "leadTimeDays": 4,
    })
    assert conflict.status_code == 409
    async with factory() as db:
        inventory = await db.scalar(
            select(SupplierInventory).where(
                SupplierInventory.offer_id == owned_offer_id,
            ),
        )
        offer = await db.get(SupplierOffer, owned_offer_id)
        assert (inventory.on_hand, inventory.reserved, offer.cost_amount) == (5, 2, 600)

    client.cookies.clear()
    customer_id = await seed_customer_session(
        client, factory, email="plain-customer@example.com",
    )
    assert customer_id
    assert (await client.get("/v1/supplier-catalog/offers")).status_code == 403


async def test_supplier_product_submission_requires_review_before_product_is_created(test_client, monkeypatch):
    client, factory = test_client
    monkeypatch.setattr(settings, "smtp_host", "mail.example.test")
    monkeypatch.setattr(settings, "smtp_from_email", "partners@byponyo.com")
    customer_id = await seed_customer_session(client, factory, email="new-maker@example.com")
    async with factory() as db:
        application = MakerApplication(
            maker_name="New Maker Studio",
            contact_person="New Maker",
            email="new-maker@example.com",
            country="Japan",
            city="Tokyo",
            product_url="https://example.test/portfolio",
            product_description="Handmade soft toys.",
            proven_desire_evidence="Customer interest has been documented.",
            materials="Cotton and recycled filling.",
            price_range="¥1,000–¥2,000",
            ponyo_exclusivity="Non-exclusive",
            status="accepted",
        )
        brand = Brand(slug="new-maker-studio", name="New Maker Studio")
        supplier = Supplier(code="NEW-MAKER", name="New Maker Studio", active=True)
        category = ProductCategory(slug="plush", name="Plush", active=True)
        db.add_all([application, brand, supplier, category])
        await db.flush()
        db.add(MakerOnboarding(
            application_id=application.id,
            status="approved",
            brand_id=brand.id,
            supplier_id=supplier.id,
        ))
        db.add(SupplierAccount(customer_id=customer_id, supplier_id=supplier.id))
        category_id = category.id
        await db.commit()
    monkeypatch.setattr(settings, "supabase_url", "https://storage.example.test")
    monkeypatch.setattr(settings, "supabase_service_role_key", SecretStr("test-service-key"))

    async def upload_images(submission_id, images):
        assert len(images) == 1
        return [f"supplier-submissions/{submission_id}/image.jpg"]

    monkeypatch.setattr("app.routers.supplier_catalog.upload_product_images", upload_images)
    image = BytesIO()
    Image.new("RGB", (20, 20), "pink").save(image, format="PNG")
    response = await client.post(
        "/v1/supplier-catalog/product-submissions",
        headers={"X-CSRF-Token": await csrf_token(client)},
        data={
            "categoryId": str(category_id),
            "name": "Pocket Moon Plush",
            "description": "A small handmade plush for collectors and thoughtful gifts.",
            "materials": "Cotton and recycled filling",
            "currency": "JPY",
            "costAmount": "1000",
            "productionCapacity": "12",
            "minimumOrderQuantity": "2",
            "leadTimeDays": "14",
            "productType": "Collectible plush",
            "sizeTier": "Small",
            "dimensions": "12 cm",
        },
        files=[("images", ("pocket-moon.png", image.getvalue(), "image/png"))],
    )
    assert response.status_code == 201, response.text
    submission_id = UUID(response.json()["data"]["id"])
    assert (await client.get("/v1/supplier-catalog/product-submissions")).json()["data"][0]["status"] == "submitted"
    async with factory() as db:
        submission = await db.get(SupplierProductSubmission, submission_id)
        assert submission.product_id is None

    client.cookies.clear()
    admin_id = await seed_customer_session(client, factory, email="product-review-admin@example.com")
    async with factory() as db:
        admin = await db.get(Customer, admin_id)
        admin.role = "admin"
        await db.commit()
    decision = await client.patch(
        f"/v1/admin/supplier-product-submissions/{submission_id}/decision",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"decision": "approve"},
    )
    assert decision.status_code == 200, decision.text
    assert decision.json()["data"]["published"] is False
    async with factory() as db:
        product = await db.get(Product, UUID(decision.json()["data"]["productId"]))
        submission = await db.get(SupplierProductSubmission, submission_id)
        variant = await db.scalar(select(ProductVariant).where(ProductVariant.product_id == product.id))
        offer = await db.scalar(select(SupplierOffer).where(SupplierOffer.variant_id == variant.id))
        inventory = await db.scalar(select(SupplierInventory).where(SupplierInventory.offer_id == offer.id))
        assert submission.status == "approved"
        assert product.published is False
        assert product.price_amount == 1200
        assert variant.stock_quantity == 12
        assert offer.cost_amount == 1000
        assert inventory.on_hand == 12

    async def translations_ready(_product, _db):
        return None

    monkeypatch.setattr("app.routers.admin.ensure_product_translations", translations_ready)
    product_id = decision.json()["data"]["productId"]
    publication_without_cutout = await client.patch(
        f"/v1/admin/products/{product_id}/publication",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"published": True},
    )
    assert publication_without_cutout.status_code == 409

    draft_payload = {
        "name": "Pocket Moon Plush · reviewed",
        "description": "A reviewed handmade plush for collectors and thoughtful gifts.",
        "categoryId": str(category_id),
        "materials": "Organic cotton and recycled filling",
        "currency": "JPY",
        "costAmount": 1100,
        "retailPriceAmount": 1990,
        "productionCapacity": 10,
        "minimumOrderQuantity": 2,
        "leadTimeDays": 12,
        "productType": "Collectible plush",
        "sizeTier": "Small",
        "dimensions": "12 cm",
        "imageAlt": "Pocket Moon plush on white",
        "weightGrams": 180,
        "editionCount": 100,
        "estimatedDeliveryDate": "2027-01-15",
        "onlyAtPonyo": True,
        "shippingCountries": ["JP"],
        "galleryImageIndexes": [1],
    }
    invalid_gallery = await client.patch(
        f"/v1/admin/supplier-product-submissions/{submission_id}/draft",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json=draft_payload,
    )
    assert invalid_gallery.status_code == 422
    draft_payload["galleryImageIndexes"] = []
    draft_update = await client.patch(
        f"/v1/admin/supplier-product-submissions/{submission_id}/draft",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json=draft_payload,
    )
    assert draft_update.status_code == 200, draft_update.text
    async with factory() as db:
        product = await db.get(Product, UUID(product_id))
        submission = await db.get(SupplierProductSubmission, submission_id)
        variant = await db.scalar(select(ProductVariant).where(ProductVariant.product_id == product.id))
        offer = await db.scalar(select(SupplierOffer).where(SupplierOffer.variant_id == variant.id))
        inventory = await db.scalar(select(SupplierInventory).where(SupplierInventory.offer_id == offer.id))
        assert product.name == "Pocket Moon Plush · reviewed"
        assert product.price_amount == variant.price_amount == 1990
        assert product.weight_grams == 180
        assert product.only_at_ponyo is True
        assert submission.cost_amount == offer.cost_amount == 1100
        assert inventory.on_hand == variant.stock_quantity == 10
    submissions_list = await client.get("/v1/admin/supplier-product-submissions")
    assert submissions_list.status_code == 200, submissions_list.text
    edited_submission = submissions_list.json()["data"][0]
    assert edited_submission["status"] == "approved"
    assert edited_submission["retailPriceAmount"] == 1990
    assert edited_submission["selectedGalleryImageIndexes"] == []

    transparent = BytesIO()
    cutout_image = Image.new("RGBA", (20, 20), (255, 0, 0, 0))
    cutout_image.putpixel((10, 10), (255, 0, 0, 255))
    cutout_image.save(transparent, format="PNG")
    normalized_cutout = validate_transparent_product_png(transparent.getvalue())
    with Image.open(BytesIO(normalized_cutout)) as checked_cutout:
        assert checked_cutout.mode == "RGBA"
        assert checked_cutout.getchannel("A").getextrema()[0] == 0
    opaque = BytesIO()
    Image.new("RGB", (20, 20), "white").save(opaque, format="PNG")
    with pytest.raises(ValueError, match="transparent pixels"):
        validate_transparent_product_png(opaque.getvalue())
    blank = BytesIO()
    Image.new("RGBA", (20, 20), (0, 0, 0, 0)).save(blank, format="PNG")
    with pytest.raises(ValueError, match="visible product pixels"):
        validate_transparent_product_png(blank.getvalue())

    async def upload_cutout(saved_product_id, content):
        assert saved_product_id == UUID(product_id)
        assert content == normalized_cutout
        return f"supplier-edited/{saved_product_id}/hero.png"

    monkeypatch.setattr("app.routers.admin.upload_product_card_image", upload_cutout)
    uploaded = await client.post(
        f"/v1/admin/products/{product_id}/card-image",
        headers={"X-CSRF-Token": await csrf_token(client)},
        files=[("image", ("hero.png", transparent.getvalue(), "image/png"))],
    )
    assert uploaded.status_code == 200, uploaded.text
    assert "/supplier-edited/" in uploaded.json()["data"]["imageUrl"]

    publication = await client.patch(
        f"/v1/admin/products/{product_id}/publication",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"published": True},
    )
    assert publication.status_code == 200, publication.text
    async with factory() as db:
        product = await db.get(Product, UUID(product_id))
        submission = await db.get(SupplierProductSubmission, submission_id)
        assert product.published is True
        assert product.checkout_enabled is False
        assert submission.status == "published"
    preview = await client.get(f"/v1/products/{product_id}")
    assert preview.status_code == 200
    assert preview.json()["data"]["availability"] == "unavailable"
    assert preview.json()["data"]["availabilityStatus"] == "Coming Soon"
    checkout = await client.patch(
        f"/v1/admin/products/{product_id}/checkout",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"enabled": True},
    )
    assert checkout.status_code == 200, checkout.text
    assert checkout.json()["data"]["checkoutEnabled"] is True
    purchasable = await client.get(f"/v1/products/{product_id}")
    assert purchasable.json()["data"]["availability"] == "available"
    assert purchasable.json()["data"]["availabilityStatus"] is None
