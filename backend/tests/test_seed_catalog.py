"""Development seed catalog keeps categories populated and sample photos distinct."""

from app.seed import PRODUCT_COLORS, PRODUCTS, PRODUCT_STATUSES
from app.demo_products import DEMO_MAKER_DATA
from types import SimpleNamespace

from app.demo_translations import DEMO_FIELD_TRANSLATIONS, DEMO_PRODUCT_TRANSLATIONS
from app.media import storefront_image_url
from app.product_categories import PRODUCT_CATEGORY_DEFINITIONS, product_category_slug
from pathlib import Path
from urllib.parse import urlsplit

import pytest
from pydantic import SecretStr
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import selectinload

from app import seed
from app.seed import _DEMO_MATERIAL_TRANSLATIONS
from app.models import (
    Base, Customer, MakerApplication, MakerOnboarding, Product, ProductImage,
    ProductCategory, ProductTranslation, ProductVariant, Supplier,
    SupplierAccount, SupplierInventory, SupplierOffer,
)
from app.security import verify_password
from app.translations import get_product_translation, source_hash


def test_catalog_has_101_unique_products_and_excludes_lineup_images():
    assert len(PRODUCTS) == 101
    slugs = {product["slug"] for product in PRODUCTS}
    assert len(slugs) == 101
    assert set(PRODUCT_COLORS) == slugs
    assert set(PRODUCT_STATUSES) == slugs
    assert all("/catalog/lineup/" not in product["image"] for product in PRODUCTS)
    public = Path(__file__).resolve().parents[2] / "public"
    assert len({product["image"] for product in PRODUCTS}) == len(PRODUCTS)
    assert all((public / product["image"].lstrip("/")).is_file() for product in PRODUCTS)
    resolved_images = [storefront_image_url(product["image"]) for product in PRODUCTS]
    assert len(set(resolved_images)) == len(PRODUCTS)
    assert all((public / urlsplit(image).path.lstrip("/")).is_file() for image in resolved_images)
    assert {product["catalog_group"] for product in PRODUCTS} == {"plush", "giant", "home"}
    assert all(product["dimensions"] and product["materials"] for product in PRODUCTS)
    assert all(product["weight_grams"] > 0 and product["edition_count"] > 0 for product in PRODUCTS)
    assert all(product["estimated_delivery_date"].isoformat() for product in PRODUCTS)
    for locale in ("ja", "ko"):
        assert {product["materials"] for product in PRODUCTS} <= _DEMO_MATERIAL_TRANSLATIONS[locale].keys()
    shipping = [product["shipping_countries"] for product in PRODUCTS]
    assert all(len(countries) == 1 and countries[0] in {"JP", "KR"} for countries in shipping)
    assert sum(countries == ["JP"] for countries in shipping) == 51
    assert sum(countries == ["KR"] for countries in shipping) == 50


def test_demo_products_cover_all_root_categories():
    definitions = {category.slug: category for category in PRODUCT_CATEGORY_DEFINITIONS}
    roots = set()
    for product in PRODUCTS:
        category_slug = product_category_slug(
            name=product["name"],
            category_name=product["category"],
            product_type=product["type"],
            tags=product["tags"],
            size_tier=product["size"],
        )
        category = definitions[category_slug]
        roots.add(category.parent_slug or category.slug)
    assert roots == {"plush", "giant", "home"}


def test_demo_translations_cover_every_live_catalog_color():
    catalog_colors = set(PRODUCT_COLORS.values())
    for locale in ("ja", "ko"):
        translations = DEMO_FIELD_TRANSLATIONS[locale]["colors"]
        assert catalog_colors <= translations.keys(), locale
        assert all(translations[color].strip() and translations[color] != color for color in catalog_colors)


def test_giant_demo_products_use_the_canonical_size_and_keep_asset_slugs():
    product = next(item for item in PRODUCTS if item["slug"] == "clementine-fox-xl")
    assert product["name"] == "Clementine Fox Ponyo XL"
    assert product["size"] == "XL"
    assert product["type"] == "Ponyo XL Plush"
    assert product["image"].endswith("/clementine-fox-xl.webp")


def test_giant_demo_product_names_and_fallback_copy_translate_the_size_label():
    for product in PRODUCTS:
        if product["catalog_group"] != "giant" or not product["name"].casefold().endswith(("giant", "xl")):
            continue
        for locale in ("ja", "ko"):
            reviewed = DEMO_PRODUCT_TRANSLATIONS[locale][product["slug"]]
            assert "Ponyo XL" in reviewed["name"]
            assert "Giant" not in reviewed["name"]
            localized = seed._demo_translation_copy(SimpleNamespace(
                slug=product["slug"],
                name=product["name"],
                tags=product["tags"],
                category_name=product["category"],
                variants=[],
            ), locale)
            assert "Ponyo XL" in localized["name"]
            assert "Giant" not in localized["description"]
            assert "Giant" not in localized["image_alt"]


@pytest.mark.asyncio
async def test_seed_unpublishes_replaced_demo_products(monkeypatch, tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'lineup-seed.db'}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(seed, "SessionLocal", sessions)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(Product(
                slug="legacy-lineup-product",
                name="Legacy lineup product",
                price_amount=10000,
                image_url="/images/ponyo-plushies.png",
                tags=["demo"],
                is_demo=True,
                published=True,
            ))
            await db.commit()
        await seed.seed_products()
        async with sessions() as db:
            product = await db.scalar(select(Product).where(Product.slug == "legacy-lineup-product"))
            assert product is not None
            assert product.published is False
            assert product.image_url == "/images/ponyo-plushies.png"
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_seed_initial_admin_is_verified_and_does_not_reset_existing_password(monkeypatch, tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'admin-seed.db'}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(seed, "SessionLocal", sessions)
    monkeypatch.setattr(seed.settings, "initial_admin_email", "hello@byponyo.com")
    monkeypatch.setattr(seed.settings, "initial_admin_password", SecretStr("InitialPass123!"))
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

        assert await seed.seed_initial_admin() is True
        async with sessions() as db:
            account = await db.scalar(select(Customer).where(Customer.email == "hello@byponyo.com"))
            assert account.role == "admin"
            assert account.email_verified is True
            assert verify_password("InitialPass123!", account.password_hash)
            original_hash = account.password_hash

        monkeypatch.setattr(seed.settings, "initial_admin_password", SecretStr("DifferentPass456!"))
        assert await seed.seed_initial_admin() is False
        async with sessions() as db:
            account = await db.scalar(select(Customer).where(Customer.email == "hello@byponyo.com"))
            assert account.password_hash == original_hash
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_local_supplier_portal_account_is_random_and_seeded_once(monkeypatch, tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'supplier-seed.db'}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(seed, "SessionLocal", sessions)
    monkeypatch.setattr(seed.settings, "environment", "local")
    monkeypatch.setattr(seed.secrets, "token_urlsafe", lambda _: "random-local-test-password")
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

        assert await seed.seed_local_supplier_test_account() == "random-local-test-password"
        async with sessions() as db:
            account = await db.scalar(select(Customer).where(
                Customer.email == seed.LOCAL_SUPPLIER_TEST_EMAIL,
            ))
            supplier = await db.scalar(select(Supplier).where(
                Supplier.code == seed.LOCAL_SUPPLIER_TEST_CODE,
            ))
            onboarding = await db.scalar(select(MakerOnboarding).where(
                MakerOnboarding.supplier_id == supplier.id,
            ))
            original_hash = account.password_hash
            assert account.role == "supplier"
            assert account.email_verified is True
            assert verify_password("random-local-test-password", account.password_hash)
            assert supplier.active is True
            assert supplier.is_demo is True
            assert onboarding.status == "approved"
            assert onboarding.brand_id is not None
            assert await db.scalar(select(func.count()).select_from(SupplierAccount)) == 1

        assert await seed.seed_local_supplier_test_account() is None
        async with sessions() as db:
            account = await db.scalar(select(Customer).where(
                Customer.email == seed.LOCAL_SUPPLIER_TEST_EMAIL,
            ))
            assert account.password_hash == original_hash

        monkeypatch.setattr(seed.settings, "environment", "production")
        assert await seed.seed_local_supplier_test_account() is None
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_seed_products_is_idempotent_without_replenishing_stock(monkeypatch, tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'seed.db'}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(seed, "SessionLocal", sessions)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        await seed.seed_products()
        async with sessions() as db:
            product = await db.scalar(select(Product).where(Product.slug == "cloud-soft-bunny"))
            assert product.reservations_open is True
            assert product.reservation_target == 50
            variant = await db.scalar(select(ProductVariant).where(ProductVariant.product_id == product.id))
            offer = await db.scalar(select(SupplierOffer).where(SupplierOffer.variant_id == variant.id))
            inventory = await db.scalar(select(SupplierInventory).where(SupplierInventory.offer_id == offer.id))
            variant.stock_quantity = 5
            inventory.on_hand = 5
            bad_translation = await db.scalar(select(ProductTranslation).where(
                ProductTranslation.product_id == product.id,
                ProductTranslation.locale == "ja",
            ))
            bad_translation.name = "Bad cached output"
            bad_translation.provider = "libretranslate"
            product.reservations_open = False
            product.reservation_target = 40
            product.is_demo = False
            frog_root = await db.scalar(select(Product).where(Product.slug == "clover-frog"))
            frog_variant = await db.scalar(select(Product).where(Product.slug == "clover-frog-giant"))
            frog_variant_row = await db.scalar(select(ProductVariant).where(
                ProductVariant.product_id == frog_variant.id,
            ))
            assert frog_root.catalog_parent_id is None
            assert frog_variant.catalog_parent_id == frog_root.id
            assert frog_variant_row.options == {"Size": "XL", "Color": "Green"}
            chair_root = await db.scalar(select(Product).where(Product.slug == "honey-accent-chair"))
            chair_variant = await db.scalar(select(Product).where(Product.slug == "rose-lounge-chair"))
            chair_root_variant = await db.scalar(select(ProductVariant).where(
                ProductVariant.product_id == chair_root.id,
            ))
            chair_variant_row = await db.scalar(select(ProductVariant).where(
                ProductVariant.product_id == chair_variant.id,
            ))
            assert chair_root.catalog_parent_id is None
            assert chair_variant.catalog_parent_id == chair_root.id
            assert chair_root_variant.options == {"Size": "Large", "Color": "Gold"}
            assert chair_variant_row.options == {"Size": "Large", "Color": "Pink"}
            assert chair_variant_row.price_amount == 36_000
            assert chair_variant.edition_count == 125
            xl_product = await db.scalar(select(Product).where(Product.slug == "penguin-pal-giant"))
            xl_image = await db.scalar(select(ProductImage).where(
                ProductImage.product_id == xl_product.id,
                ProductImage.sort_order == 0,
            ))
            xl_image.url = "/images/catalog/maker-bear.jpg"
            await db.commit()
        await seed.seed_products()
        async with sessions() as db:
            for model in (Product, ProductVariant, ProductImage, SupplierOffer, SupplierInventory):
                assert await db.scalar(select(func.count()).select_from(model)) == 101
            assert await db.scalar(select(func.count()).select_from(ProductTranslation)) == 202
            all_products = (await db.scalars(select(Product))).all()
            translations = (await db.scalars(select(ProductTranslation))).all()
            assert all(
                item.dimensions and item.materials and item.weight_grams > 0
                and item.edition_count > 0 and item.estimated_delivery_date
                for item in all_products
            )
            products_by_id = {item.id: item for item in all_products}
            assert all(
                row.fields.get("dimensions") != products_by_id[row.product_id].dimensions
                and row.fields.get("materials") != products_by_id[row.product_id].materials
                for row in translations
            )
            assert await db.scalar(select(func.count()).select_from(Product).where(Product.is_demo.is_(True))) == 101
            assert await db.scalar(select(func.count()).select_from(MakerApplication)) == 5
            assert await db.scalar(select(func.count()).select_from(MakerOnboarding)) == 5
            applications = (await db.scalars(select(MakerApplication))).all()
            onboardings = (await db.scalars(select(MakerOnboarding))).all()
            assert all(app.status == "approved" for app in applications)
            assert all(app.email.endswith("@makers.example.invalid") for app in applications)
            assert all(onboarding.status == "approved" for onboarding in onboardings)
            assert all(onboarding.invite_token_hash is None for onboarding in onboardings)
            assert all(onboarding.supplier_invite_token_hash is None for onboarding in onboardings)
            product = await db.scalar(select(Product).where(Product.slug == "cloud-soft-bunny").options(
                selectinload(Product.variants), selectinload(Product.category),
                selectinload(Product.brand), selectinload(Product.images),
            ))
            assert product.reservations_open is False
            assert product.reservation_target == 40
            assert product.is_demo is True
            assert product.checkout_enabled is False
            assert product.materials == "Soft polyester plush; polyester fiber fill; stitched details."
            xl_product = await db.scalar(select(Product).where(Product.slug == "penguin-pal-giant"))
            xl_image = await db.scalar(select(ProductImage).where(
                ProductImage.product_id == xl_product.id,
                ProductImage.sort_order == 0,
            ))
            assert xl_image.url == xl_product.image_url == "/images/catalog/demo-seed/penguin-pal-giant.webp"
            assert xl_product.shipping_countries in (["JP"], ["KR"])
            assert product.weight_grams > 0
            assert product.edition_count > 0
            assert product.estimated_delivery_date is not None
            assert product.only_at_ponyo is False
            assert product.brand.is_demo is True
            assert "fictional" in product.brand.maker_story.lower()
            variant = await db.scalar(select(ProductVariant).where(ProductVariant.product_id == product.id))
            assert variant.stock_quantity == 5
            offer = await db.scalar(select(SupplierOffer).where(SupplierOffer.variant_id == variant.id))
            inventory = await db.scalar(select(SupplierInventory).where(SupplierInventory.offer_id == offer.id))
            assert inventory.on_hand == 5
            supplier = await db.get(Supplier, offer.supplier_id)
            assert supplier.is_demo is True
            assert supplier.contact_email.endswith("@suppliers.example.invalid")
            assert offer.cost_amount == variant.price_amount * 100 // 120
            monkeypatch.setattr(
                "app.translations._translate_with_libretranslate",
                lambda *_args: pytest.fail("Demo product cache must not call LibreTranslate."),
            )
            for locale, expected_name, expected_category, expected_variant_title in (
                ("ja", "Cloud-Soft Bunny", "ぬいぐるみ", "通常版"),
                ("ko", "Cloud-Soft Bunny", "봉제 인형", "기본형"),
            ):
                translation = await get_product_translation(product, locale, db)
                assert translation.name == expected_name
                assert translation.source_hash == source_hash(product)
                assert translation.provider == "ponyo-demo"
                assert translation.fields["categoryName"] == expected_category
                assert translation.fields["materials"]
                assert translation.fields["makerStory"]
                assert translation.fields["dimensions"]
                assert translation.fields["materials"]
                assert translation.fields["variants"][str(variant.id)]["title"] == expected_variant_title
                assert "demo catalog" not in translation.description.lower()
                assert "デモカタログ" not in translation.fields["imageAlt"]
                assert "데모 카탈로그" not in translation.fields["imageAlt"]
            shelf = await db.scalar(
                select(Product)
                .options(
                    selectinload(Product.category),
                    selectinload(Product.images),
                    selectinload(Product.variants),
                    selectinload(Product.brand),
                )
                .where(Product.slug == "cloud-cubbies-shelf")
            )
            for locale in ("ja", "ko"):
                translation = await get_product_translation(shelf, locale, db)
                assert translation.fields["dimensions"] != shelf.dimensions
                assert translation.fields["materials"] != shelf.materials
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_explicit_production_seed_replaces_catalog_without_deleting_history_or_stock(
    monkeypatch, tmp_path,
):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'production-seed.db'}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(seed, "SessionLocal", sessions)
    monkeypatch.setattr(seed.settings, "environment", "production")
    current_item = PRODUCTS[0]
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            legacy_category = ProductCategory(slug="collectible-plush", name="Collectible Plush")
            matching_product = Product(
                slug=current_item["slug"],
                name="Old catalog name",
                price_amount=100,
                image_url="/images/ponyo-plushies.png",
                category=legacy_category,
                category_name="Collectible Plush",
                published=True,
                is_demo=False,
            )
            retired_product = Product(
                slug="retired-production-demo",
                name="Retired demo product",
                price_amount=100,
                image_url="/images/ponyo-plushies.png",
                published=True,
                is_demo=False,
            )
            db.add_all([matching_product, retired_product])
            await db.flush()
            old_variant = ProductVariant(
                product_id=matching_product.id,
                title="Default",
                sku="OLD-PRODUCTION-SEED",
                currency="JPY",
                price_amount=100,
                stock_quantity=7,
            )
            db.add(old_variant)
            await db.commit()

        with pytest.raises(RuntimeError, match="production"):
            await seed.seed_products()
        await seed.seed_products(allow_production=True)

        async with sessions() as db:
            assert await db.scalar(select(func.count()).select_from(Product)) == 102
            matching = await db.scalar(
                select(Product)
                .where(Product.slug == current_item["slug"])
                .options(selectinload(Product.category))
            )
            retired = await db.scalar(select(Product).where(Product.slug == "retired-production-demo"))
            assert matching.name == current_item["name"]
            assert matching.is_demo is True
            assert matching.published is True
            assert matching.checkout_enabled is False
            assert matching.category.slug == current_item["catalog_group"]
            assert retired is not None
            assert retired.published is False
            preserved_variant = await db.scalar(
                select(ProductVariant).where(ProductVariant.id == old_variant.id)
            )
            assert preserved_variant.stock_quantity == 7
    finally:
        await engine.dispose()


def test_demo_makers_are_assigned_to_the_catalog():
    assigned = {product["maker_slug"] for product in PRODUCTS}
    assert assigned == set(DEMO_MAKER_DATA)
    assert all(product["maker_slug"] in DEMO_MAKER_DATA for product in PRODUCTS)
    assert all(product["slug"] in PRODUCT_COLORS for product in PRODUCTS)
    assert all(PRODUCT_STATUSES[product["slug"]] == "Available" for product in PRODUCTS)
