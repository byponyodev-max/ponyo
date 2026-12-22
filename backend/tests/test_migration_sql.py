import importlib.util
from io import StringIO
from pathlib import Path
from unittest.mock import Mock
from uuid import uuid4

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
import sqlalchemy as sa

from app.config import settings


def test_full_migration_chain_generates_postgresql_sql_without_database(monkeypatch):
    # Match the migration step's explicit DATABASE_URL in GitHub Actions.
    monkeypatch.setattr(settings, "database_url", "postgresql+asyncpg://ponyo:ponyo@localhost:5432/ponyo_ci")
    connect = Mock(side_effect=AssertionError("Offline SQL must not open a database connection"))
    monkeypatch.setattr("sqlalchemy.ext.asyncio.async_engine_from_config", connect)
    output = StringIO()
    config = Config(output_buffer=output)
    config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "migrations"))
    scripts = ScriptDirectory.from_config(config)

    command.upgrade(config, "head", sql=True)

    sql = output.getvalue()
    assert "BEGIN;" in sql
    assert "COMMIT;" in sql
    assert "id UUID NOT NULL" in sql
    assert "ADD CONSTRAINT uq_products_sku UNIQUE (sku)" in sql
    assert "ADD COLUMN catalog_parent_id UUID" in sql
    assert "CREATE TABLE email_verification_tokens" in sql
    assert "CREATE TABLE product_preorder_reminders" in sql
    assert "size_tier IS NULL OR size_tier IN ('Small', 'Medium', 'Large', 'XL')" in sql
    assert "WARNING: Product category backfill requires this revision to run online." in sql
    for revision in scripts.walk_revisions():
        assert revision.revision in sql
    assert sql.count("-- Running upgrade") == len(list(scripts.walk_revisions()))
    connect.assert_not_called()


def test_xl_size_migration_updates_legacy_product_and_variant_data(monkeypatch, tmp_path):
    migration_path = (
        Path(__file__).resolve().parents[1]
        / "migrations" / "versions" / "20261222_0040_xl_size_tier.py"
    )
    spec = importlib.util.spec_from_file_location("xl_size_revision", migration_path)
    assert spec is not None and spec.loader is not None
    revision = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(revision)
    engine = sa.create_engine(f"sqlite:///{tmp_path / 'xl-size-migration.db'}")
    metadata = sa.MetaData()
    products = sa.Table(
        "products", metadata,
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("size_tier", sa.String(40)),
    )
    submissions = sa.Table(
        "supplier_product_submissions", metadata,
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("size_tier", sa.String(40)),
        sa.CheckConstraint(
            "size_tier IS NULL OR size_tier IN ('Small', 'Medium', 'Large', 'Giant')",
            name="ck_supplier_product_submissions_size_tier",
        ),
    )
    variants = sa.Table(
        "product_variants", metadata,
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("title", sa.String()),
        sa.Column("options", sa.JSON()),
    )
    translations = sa.Table(
        "product_translations", metadata,
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("fields", sa.JSON()),
    )
    product_id, submission_id, variant_id, translation_id = (uuid4() for _ in range(4))
    metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(products.insert(), {"id": product_id, "size_tier": "Giant"})
        connection.execute(submissions.insert(), {"id": submission_id, "size_tier": "Giant"})
        connection.execute(variants.insert(), {
            "id": variant_id,
            "title": "Giant",
            "options": {"Size": "Giant", "Color": "Green"},
        })
        connection.execute(translations.insert(), {
            "id": translation_id,
            "fields": {
                "sizeTier": "Giant",
                "variants": {
                    str(variant_id): {
                        "options": {"0": {"key": "Size", "value": "Giant"}},
                    },
                },
            },
        })
        monkeypatch.setattr(revision.context, "is_offline_mode", lambda: False)
        with Operations.context(MigrationContext.configure(connection)):
            revision.upgrade()

        assert connection.execute(
            sa.select(products.c.size_tier).where(products.c.id == product_id)
        ).scalar_one() == "XL"
        assert connection.execute(
            sa.select(submissions.c.size_tier).where(submissions.c.id == submission_id)
        ).scalar_one() == "XL"
        assert connection.execute(
            sa.select(variants.c.title, variants.c.options).where(variants.c.id == variant_id)
        ).one() == ("XL", {"Size": "XL", "Color": "Green"})
        fields = connection.execute(
            sa.select(translations.c.fields).where(translations.c.id == translation_id)
        ).scalar_one()
        assert fields["sizeTier"] == "XL"
        assert fields["variants"][str(variant_id)]["options"]["0"]["value"] == "XL"