import argparse
import asyncio
import re
import secrets
from uuid import uuid5, NAMESPACE_URL

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from app.db import SessionLocal
from app.models import (
    Brand, Customer, MakerApplication, MakerOnboarding, Product,
    ProductTranslation, ProductVariant, Supplier, SupplierAccount,
)
from app.config import settings
from app.demo_translations import DEMO_FIELD_TRANSLATIONS, DEMO_MAKER_TRANSLATIONS, DEMO_PRODUCT_TRANSLATIONS
from app.security import hash_password
from app.storefront_data import link_demo_catalog
from app.translations import _product_translation_entries, _set_nested, source_hash

from app.demo_products import DEMO_VARIANT_GROUPS, PRODUCTS, PRODUCT_COLORS, PRODUCT_STATUSES

_DEMO_CATEGORY_TRANSLATIONS = {
    "ja": {"Plush": "ぬいぐるみ", "Giant": "Ponyo XL", "Ponyo XL": "Ponyo XL", "Home": "ホーム雑貨"},
    "ko": {"Plush": "봉제 인형", "Giant": "Ponyo XL", "Ponyo XL": "Ponyo XL", "Home": "홈 데코"},
}
_DEMO_TYPE_TRANSLATIONS = {
    "ja": {"Home Decor": "ホーム雑貨", "Rug": "ラグ", "Wall Hanging": "壁飾り", "Throw Blanket": "ブランケット"},
    "ko": {"Home Decor": "홈 데코", "Rug": "러그", "Wall Hanging": "벽 장식", "Throw Blanket": "담요"},
}
_DEMO_MATERIAL_TRANSLATIONS = {
    "ja": {
        "Soft polyester plush; polyester fiber fill; stitched details.": "柔らかなポリエステル製ぬいぐるみ生地、ポリエステル綿、縫製のディテール。",
        "Soft polyester fabric; plush filling; stitched details.": "柔らかなポリエステル生地、ふっくらした詰め物、縫製のディテール。",
        "Soft polyester fabric with a finished edge.": "縁を仕上げた柔らかなポリエステル生地。",
        "Upholstery fabric with cushioned filling.": "クッション材入りの張り地。",
        "Polyester pile with a non-slip backing.": "滑り止め付き裏地を備えたポリエステルパイル。",
        "Cotton fabric with embroidered details and a wooden dowel.": "刺しゅうを施した綿生地と木製バー。",
        "Printed paper artwork with a lightweight wood frame.": "軽量な木製フレームに収めた印刷紙作品。",
        "Metal frame with an acrylic or fabric shade.": "金属フレームとアクリルまたは布製シェード。",
        "Wood composite face with a quartz movement.": "木質複合材の文字盤とクォーツ式ムーブメント。",
        "Glass mirror with an engineered wood frame.": "エンジニアードウッド枠のガラス鏡。",
        "Glazed ceramic.": "釉薬仕上げの陶器。",
        "Glass bottle, fragrance oil, and natural reed sticks.": "ガラスボトル、フレグランスオイル、天然リードスティック。",
        "Polyester fabric with an internal support frame.": "内部補強材入りのポリエステル生地。",
        "Engineered wood with a water-based finish and metal hardware.": "水性塗装仕上げのエンジニアードウッドと金属金具。",
    },
    "ko": {
        "Soft polyester plush; polyester fiber fill; stitched details.": "부드러운 폴리에스터 인형 원단, 폴리에스터 충전재, 봉제 디테일.",
        "Soft polyester fabric; plush filling; stitched details.": "부드러운 폴리에스터 원단, 폭신한 충전재, 봉제 디테일.",
        "Soft polyester fabric with a finished edge.": "가장자리를 마감한 부드러운 폴리에스터 원단.",
        "Upholstery fabric with cushioned filling.": "쿠션 충전재를 넣은 가구용 패브릭.",
        "Polyester pile with a non-slip backing.": "미끄럼 방지 뒷면이 있는 폴리에스터 파일 원단.",
        "Cotton fabric with embroidered details and a wooden dowel.": "자수 장식 면 원단과 나무 봉.",
        "Printed paper artwork with a lightweight wood frame.": "가벼운 나무 액자에 넣은 인쇄 종이 작품.",
        "Metal frame with an acrylic or fabric shade.": "금속 프레임과 아크릴 또는 패브릭 갓.",
        "Wood composite face with a quartz movement.": "목재 복합 소재 시계판과 쿼츠 무브먼트.",
        "Glass mirror with an engineered wood frame.": "가공 목재 프레임의 유리 거울.",
        "Glazed ceramic.": "유약 처리 도자기.",
        "Glass bottle, fragrance oil, and natural reed sticks.": "유리병, 향 오일, 천연 리드 스틱.",
        "Polyester fabric with an internal support frame.": "내부 지지 프레임이 있는 폴리에스터 원단.",
        "Engineered wood with a water-based finish and metal hardware.": "수성 마감 가공 목재와 금속 하드웨어.",
    },
}
_DEMO_DIMENSION_TRANSLATIONS = {
    "ja": {"Height": "高さ", "Width": "幅", "Depth": "奥行", "Length": "長さ", "Diameter": "直径"},
    "ko": {"Height": "높이", "Width": "너비", "Depth": "깊이", "Length": "길이", "Diameter": "지름"},
}
_DEMO_DISPATCH_TRANSLATIONS = {
    "ja": "配送情報は確認されていません。",
    "ko": "배송 정보가 확인되지 않았습니다.",
}
_DEMO_MAKER_FALLBACKS = {
    "ja": {
        "story": "Ponyoカタログ用の架空のデモメーカーです。実在の供給元との関係を示すものではありません。",
        "philosophy": "デモプロフィールのみです。実際のメーカー情報ではありません。",
        "process": "架空のカタログ情報のみです。製造工程や生産能力は確認されていません。",
        "specialties": ["デモ用プロフィール"],
    },
    "ko": {
        "story": "Ponyo 카탈로그용 가상 데모 메이커입니다. 실제 공급업체와의 관계를 의미하지 않습니다.",
        "philosophy": "데모 프로필일 뿐이며 실제 메이커 정보가 아닙니다.",
        "process": "가상 카탈로그 정보이며 생산 공정이나 생산 능력은 확인되지 않았습니다.",
        "specialties": ["데모 프로필"],
    },
}


def _demo_translation_copy(product: Product, locale: str) -> dict:
    group = next(tag for tag in ("plush", "giant", "home") if tag in (product.tags or []))
    category = _DEMO_CATEGORY_TRANSLATIONS[locale][product.category_name]
    color = next(
        (variant.options.get("Color") for variant in product.variants if (variant.options or {}).get("Color")),
        None,
    )
    reviewed = DEMO_PRODUCT_TRANSLATIONS[locale].get(product.slug, {})
    translated_name = reviewed.get("name", product.name)
    if color and color not in DEMO_FIELD_TRANSLATIONS[locale]["colors"]:
        raise ValueError(f"Missing reviewed demo color translation for {product.slug}: {color}")
    translated_color = DEMO_FIELD_TRANSLATIONS[locale]["colors"].get(color, "") if color else ""
    if locale == "ja":
        color_note = f"{translated_color}を基調としたデザインです。" if translated_color else ""
        description = reviewed.get("description") or f"{translated_name}は、Ponyoの{category}コレクションの一品です。{color_note}"
        image_alt = reviewed.get("image_alt") or f"{translated_name}の商品画像。"
    else:
        color_note = f"{translated_color} 색상을 중심으로 디자인했습니다." if translated_color else ""
        description = reviewed.get("description") or f"Ponyo {category} 컬렉션의 제품입니다. {color_note}"
        image_alt = reviewed.get("image_alt") or f"{translated_name} 상품 이미지입니다."
    return {
        "name": translated_name,
        "description": description.strip(),
        "image_alt": image_alt,
        "group": group,
    }


def _reviewed_demo_fields(product: Product, locale: str) -> dict:
    reviewed = _demo_translation_copy(product, locale)
    fields = DEMO_FIELD_TRANSLATIONS[locale]
    translated_fields = {}
    for path, source in _product_translation_entries(product):
        field = path[0]
        if field == "categoryName":
            translated = fields["categories"].get(source, _DEMO_CATEGORY_TRANSLATIONS[locale].get(source, source))
        elif field == "productType":
            translated = fields["types"].get(source, _DEMO_TYPE_TRANSLATIONS[locale].get(source, source))
        elif field == "sizeTier":
            translated = fields["sizes"].get(source, source)
        elif field == "dimensions":
            translated = re.sub(
                r"\b(Height|Width|Depth|Length|Diameter)\b",
                lambda match: _DEMO_DIMENSION_TRANSLATIONS[locale][match.group(0)],
                source,
            )
        elif field == "dispatchTime":
            translated = _DEMO_DISPATCH_TRANSLATIONS[locale]
        elif field == "materials":
            translated = _DEMO_MATERIAL_TRANSLATIONS[locale].get(source, fields["materials"])
        elif field.startswith("maker"):
            if product.brand is None:
                raise ValueError(f"Missing demo maker for {product.slug}.")
            maker = DEMO_MAKER_TRANSLATIONS[locale].get(
                product.brand.slug, _DEMO_MAKER_FALLBACKS[locale],
            )
            maker_field = {
                "makerStory": "story",
                "makerPhilosophy": "philosophy",
                "makerProcess": "process",
                "makerLocation": "location",
                "makerSpecialties": "specialties",
            }[field]
            maker_value = maker.get(maker_field, source)
            if field == "makerSpecialties":
                translated = maker_value[min(int(path[-1]), len(maker_value) - 1)]
            else:
                translated = maker_value
        elif field in {"imageAlt", "imageAlts"}:
            translated = reviewed["image_alt"]
        elif field == "variants":
            if path[-1] == "title":
                translated = fields["variant_title"]
            elif path[-1] == "key":
                translated = fields["option_keys"].get(source, source)
            else:
                translated = fields["colors"].get(source, fields["sizes"].get(source, source))
        else:
            raise ValueError(f"Missing reviewed demo translation for {product.slug}: {'.'.join(path)}")
        _set_nested(translated_fields, path, translated)
    return translated_fields


async def _seed_demo_translations(db) -> None:
    slugs = {product["slug"] for product in PRODUCTS}
    products = (await db.scalars(
        select(Product).where(Product.slug.in_(slugs)).options(
            selectinload(Product.variants), selectinload(Product.category),
            selectinload(Product.brand), selectinload(Product.images),
        )
    )).all()
    if {product.slug for product in products} != slugs:
        raise RuntimeError("The demo translation catalog does not match the seeded products.")
    for product in products:
        digest = source_hash(product)
        for locale in ("ja", "ko"):
            copy = _demo_translation_copy(product, locale)
            translation = await db.scalar(select(ProductTranslation).where(
                ProductTranslation.product_id == product.id,
                ProductTranslation.locale == locale,
            ))
            if translation is None:
                translation = ProductTranslation(
                    product_id=product.id, locale=locale, source_hash=digest,
                    name=copy["name"], description=copy["description"],
                    fields=_reviewed_demo_fields(product, locale), provider="ponyo-demo",
                )
                db.add(translation)
            else:
                translation.source_hash = digest
                translation.name = copy["name"]
                translation.description = copy["description"]
                translation.fields = _reviewed_demo_fields(product, locale)
                translation.provider = "ponyo-demo"


def stable_id(value: str):
    return uuid5(NAMESPACE_URL, f"https://ponyo.example/products/{value}")


LOCAL_SUPPLIER_TEST_EMAIL = "supplier-test@example.com"
LOCAL_SUPPLIER_TEST_CODE = "LOCAL-TEST-STUDIO"


async def seed_initial_admin() -> bool:
    email = str(settings.initial_admin_email).strip().lower()
    async with SessionLocal() as db:
        existing = await db.scalar(select(Customer).where(func.lower(Customer.email) == email))
        if existing is not None:
            if existing.role != "admin":
                raise RuntimeError("INITIAL_ADMIN_EMAIL is already assigned to a non-admin account.")
            return False

        password = settings.initial_admin_password.get_secret_value()
        if not password:
            raise RuntimeError("Set INITIAL_ADMIN_PASSWORD before starting with a new database.")
        first_name = settings.initial_admin_first_name.strip()
        if not 1 <= len(first_name) <= 120:
            raise RuntimeError("INITIAL_ADMIN_FIRST_NAME must contain 1 to 120 characters.")
        if (
            not 8 <= len(password) <= 128
            or not any(character.isdigit() for character in password)
            or not any(not character.isalnum() for character in password)
        ):
            raise RuntimeError("INITIAL_ADMIN_PASSWORD must be 8 to 128 characters and include a number and a special character.")

        db.add(Customer(
            email=email,
            first_name=first_name,
            password_hash=hash_password(password),
            email_verified=True,
            role="admin",
        ))
        try:
            await db.commit()
        except IntegrityError as error:
            await db.rollback()
            existing = await db.scalar(select(Customer).where(func.lower(Customer.email) == email))
            if existing is not None and existing.role == "admin":
                return False
            raise RuntimeError("Could not safely create the initial admin account.") from error
        return True


async def seed_local_supplier_test_account() -> str | None:
    if settings.environment != "local":
        return None

    async with SessionLocal() as db:
        existing_customer = await db.scalar(
            select(Customer).where(func.lower(Customer.email) == LOCAL_SUPPLIER_TEST_EMAIL)
        )
        if existing_customer is not None:
            assignment = await db.get(SupplierAccount, existing_customer.id)
            supplier = await db.get(Supplier, assignment.supplier_id) if assignment else None
            onboarding = await db.scalar(select(MakerOnboarding).where(
                MakerOnboarding.supplier_id == supplier.id if supplier else False,
                MakerOnboarding.status == "approved",
                MakerOnboarding.brand_id.is_not(None),
            ))
            if (
                existing_customer.role != "supplier"
                or not existing_customer.email_verified
                or supplier is None
                or supplier.code != LOCAL_SUPPLIER_TEST_CODE
                or not supplier.active
                or onboarding is None
            ):
                raise RuntimeError(
                    f"{LOCAL_SUPPLIER_TEST_EMAIL} exists but is not the local test supplier account."
                )
            return None

        existing_supplier = await db.scalar(
            select(Supplier).where(Supplier.code == LOCAL_SUPPLIER_TEST_CODE)
        )
        existing_brand = await db.scalar(
            select(Brand).where(Brand.slug == "ponyo-local-test-studio")
        )
        existing_application = await db.scalar(
            select(MakerApplication).where(MakerApplication.email == LOCAL_SUPPLIER_TEST_EMAIL)
        )
        if existing_supplier or existing_brand or existing_application:
            raise RuntimeError("Local supplier test fixture identifiers are already in use.")

        password = secrets.token_urlsafe(24)
        application = MakerApplication(
            maker_name="Ponyo Local Test Studio",
            contact_person="Local Test Maker",
            email=LOCAL_SUPPLIER_TEST_EMAIL,
            country="Japan",
            city="Tokyo",
            product_url="https://ponyo.example/local-test-studio",
            product_description="Fictional local-only supplier portal test profile.",
            proven_desire_evidence="Local test fixture; no real customer demand is represented.",
            materials="Test materials; not a verified product claim.",
            price_range="Local test fixture",
            ponyo_exclusivity="No commercial relationship; local-only test fixture.",
            status="accepted",
        )
        brand = Brand(
            slug="ponyo-local-test-studio",
            name="Ponyo Local Test Studio",
            is_demo=True,
            maker_story="A fictional studio used only to test the local supplier portal.",
        )
        supplier = Supplier(
            code=LOCAL_SUPPLIER_TEST_CODE,
            name="Ponyo Local Test Studio",
            contact_email=LOCAL_SUPPLIER_TEST_EMAIL,
            is_demo=True,
            active=True,
        )
        customer = Customer(
            email=LOCAL_SUPPLIER_TEST_EMAIL,
            first_name="Local",
            last_name="Maker",
            password_hash=hash_password(password),
            email_verified=True,
            role="supplier",
        )
        db.add_all([application, brand, supplier, customer])
        await db.flush()
        db.add_all([
            MakerOnboarding(
                application_id=application.id,
                status="approved",
                brand_id=brand.id,
                supplier_id=supplier.id,
                supplier_account_id=customer.id,
                brand_story="A fictional studio used only to test the local supplier portal.",
                philosophy="A local-only test profile.",
                process="No real products or manufacturing are represented.",
                specialties=["Local portal testing"],
                product_categories=["plush"],
                review_note="Local-only test fixture; not a real supplier approval.",
            ),
            SupplierAccount(customer_id=customer.id, supplier_id=supplier.id),
        ])
        await db.commit()
        return password


async def _seed_demo_variant_groups(db, products_by_slug: dict[str, Product]) -> None:
    grouped_slugs = set()
    for root_slug, child_options in DEMO_VARIANT_GROUPS.items():
        root = products_by_slug.get(root_slug)
        if root is None:
            raise RuntimeError(f"Missing demo variant group root: {root_slug}")
        if root_slug in grouped_slugs:
            raise RuntimeError(f"Demo product cannot belong to multiple variant groups: {root_slug}")
        grouped_slugs.add(root_slug)
        for child_slug, options in child_options.items():
            child = products_by_slug.get(child_slug)
            if child is None:
                raise RuntimeError(f"Missing demo variant group member: {child_slug}")
            if child_slug in grouped_slugs or child.id == root.id:
                raise RuntimeError(f"Demo product cannot belong to multiple variant groups: {child_slug}")
            grouped_slugs.add(child_slug)
            child.catalog_parent = root
            variants = (await db.scalars(
                select(ProductVariant).where(ProductVariant.product_id == child.id)
            )).all()
            if not variants:
                raise RuntimeError(f"Demo variant group member has no variants: {child_slug}")
            for variant in variants:
                variant.options = {**(variant.options or {}), **options}


async def seed_products(*, allow_production: bool = False) -> None:
    if settings.environment == "production" and not allow_production:
        raise RuntimeError("Demo catalog and supplier seeds must not run in production.")
    async with SessionLocal() as db:
        active_slugs = {item["slug"] for item in PRODUCTS}
        products_by_slug = {}
        existing_products = (await db.scalars(select(Product))).all()
        for product in existing_products:
            if product.slug not in active_slugs and (allow_production or product.is_demo):
                product.published = False
        for item in PRODUCTS:
            product_id = stable_id(item["slug"])
            status = PRODUCT_STATUSES[item["slug"]]
            stock_quantity = item["stock"] if status == "Available" else 0
            product = await db.scalar(select(Product).where(Product.slug == item["slug"]))
            if product is None:
                product = Product(
                    id=product_id,
                    sku=f"PNY-{re.sub(r'[^A-Z0-9]+', '-', item['slug'].upper()).strip('-')}",
                    slug=item["slug"],
                    name=item["name"],
                    description=item["description"],
                    currency="JPY",
                    price_amount=item["price"],
                    availability="available" if status == "Available" else "unavailable",
                    availability_status=status,
                    category_name=item["category"],
                    product_type=item["type"],
                    supplier_name=item["supplier"],
                    shipping_countries=item["shipping_countries"],
                    image_url=item["image"],
                    image_alt=item["alt"],
                    tags=item["tags"],
                    size_tier=item["size"],
                    dimensions=item["dimensions"],
                    materials=item["materials"],
                    weight_grams=item["weight_grams"],
                    edition_count=item["edition_count"],
                    estimated_delivery_date=item["estimated_delivery_date"],
                    dispatch_time="Demo destination set for catalog preview; shipping not confirmed",
                    only_at_ponyo=False,
                    reservations_open=True,
                    reservation_target=50,
                    is_demo=True,
                    published=True,
                    checkout_enabled=False,
                )
                db.add(product)
                await db.flush()
            else:
                product.sku = f"PNY-{re.sub(r'[^A-Z0-9]+', '-', item['slug'].upper()).strip('-')}"
                product.name = item["name"]
                product.description = item["description"]
                product.currency = "JPY"
                product.price_amount = item["price"]
                product.availability = "available" if status == "Available" else "unavailable"
                product.availability_status = status
                product.category_name = item["category"]
                product.product_type = item["type"]
                product.supplier_name = item["supplier"]
                product.shipping_countries = item["shipping_countries"]
                product.image_url = item["image"]
                product.image_alt = item["alt"]
                product.tags = item["tags"]
                product.size_tier = item["size"]
                product.dimensions = item["dimensions"]
                product.materials = item["materials"]
                product.weight_grams = item["weight_grams"]
                product.edition_count = item["edition_count"]
                product.estimated_delivery_date = item["estimated_delivery_date"]
                product.only_at_ponyo = False
                product.dispatch_time = "Demo destination set for catalog preview; shipping not confirmed"
                product.is_demo = True
                product.published = True
                product.checkout_enabled = False
            products_by_slug[item["slug"]] = product
            variant = await db.scalar(select(ProductVariant).where(ProductVariant.product_id == product.id, ProductVariant.title == "Default"))
            if variant is None:
                db.add(ProductVariant(
                    id=stable_id(f"{item['slug']}-default"),
                    product_id=product.id,
                    title="Default",
                    sku=f"PNV-{re.sub(r'[^A-Z0-9]+', '-', item['slug'].upper()).strip('-')}-DEFAULT",
                    options={"Size": item["size"], "Color": PRODUCT_COLORS[item["slug"]]},
                    currency="JPY",
                    price_amount=item["price"],
                    stock_quantity=stock_quantity,
                    active=True,
                ))
            else:
                variant.sku = f"PNV-{re.sub(r'[^A-Z0-9]+', '-', item['slug'].upper()).strip('-')}-DEFAULT"
                variant.options = {"Size": item["size"], "Color": PRODUCT_COLORS[item["slug"]]}
                variant.currency = "JPY"
                variant.price_amount = item["price"]
                # Re-running the fixture must not replenish previously reserved/sold stock.
                variant.active = True
        await db.flush()
        await _seed_demo_variant_groups(db, products_by_slug)
        await db.flush()
        await link_demo_catalog(db, allow_production=allow_production)
        await _seed_demo_translations(db)
        await db.commit()


async def seed_startup_data() -> None:
    await seed_initial_admin()
    if settings.environment != "production":
        await seed_products()
    test_supplier_password = await seed_local_supplier_test_account()
    if test_supplier_password:
        print(
            "LOCAL SUPPLIER TEST ACCOUNT CREATED\n"
            f"Email: {LOCAL_SUPPLIER_TEST_EMAIL}\n"
            f"Password: {test_supplier_password}\n"
            "This password is shown only once. Use it at /supplier-portal."
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--production-catalog",
        action="store_true",
        help="Replace the production demo catalog after an explicit confirmation.",
    )
    arguments = parser.parse_args()
    if arguments.production_catalog:
        if settings.environment != "production":
            parser.error("--production-catalog is only available in production.")
        expected_confirmation = "REPLACE PRODUCTION DEMO CATALOG"
        if input(f"Type {expected_confirmation!r} to continue: ") != expected_confirmation:
            parser.error("Production catalog confirmation did not match; no changes were made.")
        asyncio.run(seed_products(allow_production=True))
    else:
        asyncio.run(seed_startup_data())
