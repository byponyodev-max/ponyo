import json
from io import BytesIO
from types import SimpleNamespace

import pytest

from app import translations
from app.config import settings


def test_libretranslate_request_includes_configured_endpoint_and_api_key(monkeypatch):
    calls = []

    def fake_urlopen(request, timeout):
        calls.append((request, timeout))
        return BytesIO(json.dumps({"translatedText": "こんにちは"}, ensure_ascii=False).encode("utf-8"))

    monkeypatch.setattr(settings, "libretranslate_url", "http://translator.test/")
    monkeypatch.setattr(settings, "libretranslate_api_key", "test-key")
    monkeypatch.setattr(settings, "translation_timeout_seconds", 3)
    monkeypatch.setattr(translations, "urlopen", fake_urlopen)

    assert translations._translate_with_libretranslate("Hello", "ja") == "こんにちは"

    request, timeout = calls[0]
    assert request.full_url == "http://translator.test/translate"
    assert request.get_method() == "POST"
    assert request.get_header("Content-type") == "application/json"
    assert json.loads(request.data) == {
        "q": "Hello",
        "source": "auto",
        "target": "ja",
        "format": "text",
        "api_key": "test-key",
    }
    assert timeout == 3


def test_libretranslate_rejects_empty_response(monkeypatch):
    monkeypatch.setattr(translations, "urlopen", lambda *_args, **_kwargs: BytesIO(b'{"translatedText":" " }'))

    with pytest.raises(translations.TranslationUnavailableError, match="empty translation"):
        translations._translate_with_libretranslate("Hello", "ja")


@pytest.mark.asyncio
async def test_libretranslate_translates_every_customer_visible_product_field(monkeypatch):
    variant = SimpleNamespace(
        active=True,
        id="variant-1",
        title="Default",
        options={"Color": "Cream"},
    )
    image = SimpleNamespace(id="image-1", sort_order=0, alt="Cream plush bunny")
    brand = SimpleNamespace(
        maker_story="A maker story.",
        philosophy="A maker philosophy.",
        process="A maker process.",
        location="Japan",
        specialties=["Plush toys"],
    )
    product = SimpleNamespace(
        name="Cloud Bunny",
        description="A soft cream bunny.",
        category=SimpleNamespace(name="Plush"),
        category_name="Plush",
        product_type="Plush",
        materials="Polyester plush.",
        dimensions="30 cm",
        dispatch_time="Ships in 1-3 days",
        size_tier="Small",
        image_alt="A cream bunny plush",
        images=[image],
        variants=[variant],
        brand=brand,
    )
    monkeypatch.setattr(settings, "translation_provider", "libretranslate")
    monkeypatch.setattr(
        translations,
        "_translate_with_libretranslate",
        lambda text, language: f"{language}:{text}",
    )

    name, description, fields = await translations._translate_product(product, "ja")

    assert name == "ja:Cloud Bunny"
    assert description == "ja:A soft cream bunny."
    assert fields["categoryName"] == "ja:Plush"
    assert fields["productType"] == "ja:Plush"
    assert fields["materials"] == "ja:Polyester plush."
    assert fields["dimensions"] == "ja:30 cm"
    assert fields["dispatchTime"] == "ja:Ships in 1-3 days"
    assert fields["sizeTier"] == "ja:Small"
    assert fields["imageAlt"] == "ja:A cream bunny plush"
    assert fields["imageAlts"]["image-1"] == "ja:Cream plush bunny"
    assert fields["variants"]["variant-1"]["title"] == "ja:Default"
    assert fields["variants"]["variant-1"]["options"]["0"]["key"] == "ja:Color"
    assert fields["variants"]["variant-1"]["options"]["0"]["value"] == "ja:Cream"
    assert fields["makerStory"] == "ja:A maker story."
    assert fields["makerPhilosophy"] == "ja:A maker philosophy."
    assert fields["makerProcess"] == "ja:A maker process."
    assert fields["makerLocation"] == "ja:Japan"
    assert fields["makerSpecialties"]["0"] == "ja:Plush toys"


@pytest.mark.asyncio
async def test_seeded_demo_name_fallback_is_translated_without_replacing_reviewed_fields(monkeypatch):
    product = SimpleNamespace(
        id="product-1",
        name="Honey Accent Chair",
        description="Source description",
        category=None,
        category_name="Furniture",
        product_type="Chair",
        materials="Upholstery fabric.",
        dimensions="85 cm",
        dispatch_time="Ships soon",
        size_tier="Large",
        image_alt="A chair",
        images=[],
        variants=[],
        brand=None,
    )
    cached = SimpleNamespace(
        product_id=product.id,
        source_hash=translations.source_hash(product),
        name=product.name,
        description="Reviewed Japanese description",
        fields={"makerStory": "Reviewed Japanese maker story"},
        provider="ponyo-demo",
    )
    calls = []

    async def fake_get_app_translations(entries, locale, _db):
        calls.append((entries, locale))
        return {entries[0][0]: "ハニーアクセントチェア"}

    class FakeDb:
        async def scalar(self, _query):
            return cached

    monkeypatch.setattr(translations, "get_app_translations", fake_get_app_translations)

    result = await translations.get_product_translation(product, "ja", FakeDb())

    assert result.name == "ハニーアクセントチェア"
    assert result.description == "Reviewed Japanese description"
    assert result.fields == {"makerStory": "Reviewed Japanese maker story"}
    assert result.provider == "libretranslate"
    assert calls == [([(f"catalog.product.name.{product.id}", product.name)], "ja")]


@pytest.mark.asyncio
async def test_catalog_name_fallbacks_are_translated_in_one_batch(monkeypatch):
    products = [
        SimpleNamespace(
            id=f"product-{index}",
            name=name,
            description="Source description",
            category=None,
            category_name="Furniture",
            product_type="Chair",
            materials="Upholstery fabric.",
            dimensions="85 cm",
            dispatch_time="Ships soon",
            size_tier="Large",
            image_alt="A chair",
            images=[],
            variants=[],
            brand=None,
        )
        for index, name in enumerate(("Honey Accent Chair", "Cloud Sofa"))
    ]
    cached = [
        SimpleNamespace(
            product_id=product.id,
            source_hash=translations.source_hash(product),
            name=product.name,
            description="Reviewed description",
            fields={},
            provider="ponyo-demo",
        )
        for product in products
    ]
    calls = []

    async def fake_get_app_translations(entries, locale, _db):
        calls.append((entries, locale))
        return {key: f"{locale}:{text}" for key, text in entries}

    class FakeDb:
        async def scalars(self, _query):
            return cached

    monkeypatch.setattr(translations, "get_app_translations", fake_get_app_translations)

    await translations.translate_cached_demo_product_names(products, "ko", FakeDb())

    assert [item.name for item in cached] == ["ko:Honey Accent Chair", "ko:Cloud Sofa"]
    assert all(item.provider == "libretranslate" for item in cached)
    assert len(calls) == 1
    assert calls[0][1] == "ko"
    assert len(calls[0][0]) == 2
