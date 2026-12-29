"""Development-only linked catalog fixtures; no real supplier partnerships implied."""

import re
from uuid import NAMESPACE_URL, uuid4, uuid5

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.models import (
    Brand, MakerApplication, MakerOnboarding, Order, OrderStatusHistory, Product,
    ProductCategory, ProductImage, Supplier, SupplierInventory, SupplierOffer, utc_now,
)
from app.demo_products import DEMO_MAKER_DATA, DEMO_MAKER_PROFILES, PRODUCTS
from app.product_categories import PRODUCT_CATEGORY_DEFINITIONS, product_category_slug

DEMO_PRODUCTS_BY_SLUG = {product["slug"]: product for product in PRODUCTS}


def demo_id(kind: str, key: str):
    return uuid5(NAMESPACE_URL, f"https://ponyo.example/demo/{kind}/{key}")


def catalog_slug(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug[:140] or f"catalog-{demo_id('name', name).hex[:16]}"


async def ensure_product_category_taxonomy(db: AsyncSession) -> dict[str, ProductCategory]:
    categories: dict[str, ProductCategory] = {}
    for definition in PRODUCT_CATEGORY_DEFINITIONS:
        category = await db.scalar(select(ProductCategory).where(ProductCategory.slug == definition.slug))
        if category is None:
            category = ProductCategory(id=uuid4(), slug=definition.slug, name=definition.name)
            db.add(category)
        category.name = definition.name
        category.parent_id = categories[definition.parent_slug].id if definition.parent_slug else None
        category.active = True
        categories[definition.slug] = category
        await db.flush()
    return categories


async def ensure_demo_maker_applications(db: AsyncSession) -> None:
    for maker_slug, maker in DEMO_MAKER_DATA.items():
        maker_products = [
            product for product in PRODUCTS if product["maker_slug"] == maker_slug
        ]
        email = f"{maker_slug}@makers.example.invalid"
        application = await db.scalar(select(MakerApplication).where(MakerApplication.email == email))
        if application is None:
            application = MakerApplication(
                id=demo_id("maker-application", maker_slug),
                maker_name=maker["name"],
                contact_person="Ponyo demo profile",
                email=email,
                country=maker["country"],
                city=maker["city"],
                product_url=f"https://ponyo.example/demo-makers/{maker_slug}",
                product_description="Fictional demo-maker profile for catalog preview; no real products or supplier relationship are represented.",
                proven_desire_evidence="Demo-only record; no customer demand or maker history is represented.",
                materials="Unverified demo placeholder; no real maker materials are represented.",
                price_range=(
                    f"JPY {min(product['price'] for product in maker_products):,}"
                    f"–{max(product['price'] for product in maker_products):,}"
                ),
                product_photos=[product["image"] for product in maker_products],
                ponyo_exclusivity="Fictional demo record only; no exclusivity agreement exists.",
                status="approved",
            )
            db.add(application)
            await db.flush()
        onboarding = await db.scalar(select(MakerOnboarding).where(
            MakerOnboarding.application_id == application.id,
        ))
        if onboarding is None:
            brand = await db.scalar(select(Brand).where(Brand.slug == maker_slug))
            onboarding = MakerOnboarding(
                id=demo_id("maker-onboarding", maker_slug),
                application_id=application.id,
                status="approved",
                brand_story=maker["maker_story"],
                philosophy=maker["philosophy"],
                process=maker["process"],
                specialties=maker["specialties"],
                product_categories=sorted({product["catalog_group"] for product in maker_products}),
                review_note="Approved for demo catalog preview only; not a real supplier approval.",
                reviewed_at=utc_now(),
                brand_id=brand.id if brand else None,
            )
            db.add(onboarding)


async def link_demo_catalog(db: AsyncSession, *, allow_production: bool = False) -> None:
    """Link demo relations without replenishing stock or overwriting supplier edits."""
    if settings.environment == "production" and not allow_production:
        raise RuntimeError("Demo supplier data must not be created in production.")
    categories = await ensure_product_category_taxonomy(db)
    products_query = select(Product).options(selectinload(Product.variants))
    if allow_production:
        products_query = products_query.where(Product.slug.in_(DEMO_PRODUCTS_BY_SLUG))
    products = (await db.scalars(products_query)).all()
    for product in products:
        demo_item = DEMO_PRODUCTS_BY_SLUG.get(product.slug)
        if demo_item:
            category = categories[demo_item["catalog_group"]]
            product.category_id = category.id
            product.category_name = category.name
        elif product.category_id is None:
            slug = product_category_slug(
                name=product.name,
                category_name=product.category_name,
                product_type=product.product_type,
                tags=product.tags,
                size_tier=product.size_tier,
            )
            category = categories[slug]
            product.category_id = category.id
            product.category_name = category.name
        is_ponyo_giant = not demo_item and (
            product.supplier_name.strip().casefold() == "ponyo"
            and product_category_slug(
                name=product.name,
                category_name=product.category_name,
                product_type=product.product_type,
                tags=product.tags,
                size_tier=product.size_tier,
            ) == "giant"
        )
        brand_slug = (
            demo_item["maker_slug"] if demo_item
            else "ponyo-giant" if is_ponyo_giant
            else catalog_slug(product.supplier_name)
        )
        brand_name = (
            DEMO_MAKER_PROFILES[brand_slug]["name"] if demo_item
            else "Ponyo" if is_ponyo_giant
            else product.supplier_name
        )
        brand = await db.scalar(select(Brand).where(Brand.slug == brand_slug))
        existing_brand = await db.get(Brand, product.brand_id) if product.brand_id else None
        if brand is None and existing_brand and existing_brand.is_demo and existing_brand.slug == "domina":
            brand = existing_brand
            brand.slug = brand_slug
            brand.name = brand_name
            await db.flush()
        if brand is None:
            brand = Brand(id=demo_id("brand", brand_slug), slug=brand_slug, name=brand_name, is_demo=True)
            db.add(brand)
            await db.flush()
        elif brand.is_demo:
            brand.name = brand_name
        product.brand_id = brand.id
        profile = DEMO_MAKER_PROFILES.get(brand.slug)
        if brand.is_demo and profile:
            for field, value in profile.items():
                setattr(brand, field, value)
        primary_image = await db.scalar(select(ProductImage).where(
            ProductImage.product_id == product.id,
            ProductImage.sort_order == 0,
        ))
        if primary_image is None:
            db.add(ProductImage(id=demo_id("image", str(product.id)), product_id=product.id, url=product.image_url, alt=product.image_alt, sort_order=0))
        elif brand.is_demo:
            primary_image.url = product.image_url
            primary_image.alt = product.image_alt
        # A manufacturer/brand is not a supplier business. Use explicitly fictional wholesalers.
        supplier_code = {
            "plush": "DEMO-PLUSH",
            "giant": "DEMO-XL",
            "home": "DEMO-HOME",
        }[demo_item["catalog_group"]] if demo_item else (
            "DEMO-XL" if product_category_slug(
            name=product.name,
            category_name=product.category_name,
            product_type=product.product_type,
            tags=product.tags,
            size_tier=product.size_tier,
            ) == "giant" else "DEMO-PLUSH"
        )
        supplier = await db.scalar(select(Supplier).where(Supplier.code == supplier_code))
        if supplier is None:
            supplier = Supplier(
                id=demo_id("supplier", supplier_code), code=supplier_code,
                name={
                    "DEMO-PLUSH": "Demo Plush Wholesale",
                    "DEMO-XL": "Demo Ponyo XL Plush Wholesale",
                    "DEMO-HOME": "Demo Home Goods Wholesale",
                }[supplier_code],
                contact_email=f"{supplier_code.lower()}@suppliers.example.invalid",
                is_demo=True,
            )
            db.add(supplier)
            await db.flush()
        for variant in product.variants:
            # Do not invent another offer for a variant already supplied by someone.
            offer = await db.scalar(select(SupplierOffer).where(SupplierOffer.variant_id == variant.id).order_by(SupplierOffer.id))
            if offer is None:
                offer = SupplierOffer(
                    id=demo_id("offer", str(variant.id)), supplier_id=supplier.id,
                    variant_id=variant.id, supplier_sku=f"DEMO-{variant.id.hex[:24].upper()}",
                    cost_amount=max(0, variant.price_amount * 100 // 120), currency=variant.currency,
                    is_primary=True,
                )
                db.add(offer)
                await db.flush()
            elif not offer.is_primary:
                offer_count = await db.scalar(select(func.count()).select_from(SupplierOffer).where(
                    SupplierOffer.variant_id == variant.id,
                )) or 0
                if offer_count == 1:
                    offer.is_primary = True
            if not await db.scalar(select(SupplierInventory.id).where(SupplierInventory.offer_id == offer.id)):
                db.add(SupplierInventory(
                    id=demo_id("inventory", str(offer.id)), offer_id=offer.id,
                    on_hand=max(0, variant.stock_quantity), reserved=0,
                ))
    for order in (await db.scalars(select(Order))).all():
        if not await db.scalar(select(OrderStatusHistory.id).where(OrderStatusHistory.order_id == order.id)):
            db.add(OrderStatusHistory(
                id=demo_id("order-history", str(order.id)), order_id=order.id,
                to_status=order.status, payment_status=order.payment_status,
                fulfillment_status=order.fulfillment_status, source="legacy_snapshot",
                event_key="legacy_snapshot", created_at=order.updated_at,
            ))
    await ensure_demo_maker_applications(db)
    await db.flush()