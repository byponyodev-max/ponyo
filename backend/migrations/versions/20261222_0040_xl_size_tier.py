"""Restore XL as the fourth canonical size tier."""

import copy

from alembic import context, op
import sqlalchemy as sa


revision = "20261222_0040"
down_revision = "20261222_0039"
branch_labels = None
depends_on = None


def _convert_translation_sizes(connection, source: str, target: str) -> None:
    table = sa.table(
        "product_translations",
        sa.column("id", sa.Uuid()),
        sa.column("fields", sa.JSON()),
    )
    for row in connection.execute(sa.select(table.c.id, table.c.fields)).mappings():
        fields = row["fields"]
        if not isinstance(fields, dict):
            continue
        updated = copy.deepcopy(fields)
        if isinstance(updated.get("sizeTier"), str) and updated["sizeTier"].casefold() == source.casefold():
            updated["sizeTier"] = target
        variants = updated.get("variants")
        if isinstance(variants, dict):
            for variant in variants.values():
                if not isinstance(variant, dict):
                    continue
                options = variant.get("options")
                if not isinstance(options, dict):
                    continue
                for option in options.values():
                    if (
                        isinstance(option, dict)
                        and isinstance(option.get("key"), str)
                        and option["key"].casefold() == "size"
                        and isinstance(option.get("value"), str)
                        and option["value"].casefold() == source.casefold()
                    ):
                        option["value"] = target
        if updated != fields:
            connection.execute(
                table.update().where(table.c.id == row["id"]).values(fields=updated)
            )


def _convert_variant_sizes(connection, source: str, target: str) -> None:
    table = sa.table(
        "product_variants",
        sa.column("id", sa.Uuid()),
        sa.column("title", sa.String()),
        sa.column("options", sa.JSON()),
    )
    for row in connection.execute(
        sa.select(table.c.id, table.c.title, table.c.options)
    ).mappings():
        title = (
            target
            if isinstance(row["title"], str) and row["title"].casefold() == source.casefold()
            else row["title"]
        )
        options = row["options"]
        updated_options = dict(options) if isinstance(options, dict) else options
        changed = title != row["title"]
        if isinstance(updated_options, dict):
            for key, value in updated_options.items():
                if key.casefold() == "size" and isinstance(value, str) and value.casefold() == source.casefold():
                    updated_options[key] = target
                    changed = True
        if changed:
            connection.execute(
                table.update()
                .where(table.c.id == row["id"])
                .values(title=title, options=updated_options)
            )


def _convert_size_tiers(source: str, target: str) -> None:
    op.execute(
        sa.text(
            f"UPDATE products SET size_tier = '{target}' "
            f"WHERE lower(trim(size_tier)) = '{source.casefold()}'"
        )
    )
    op.execute(
        sa.text(
            f"UPDATE supplier_product_submissions SET size_tier = '{target}' "
            f"WHERE lower(trim(size_tier)) = '{source.casefold()}'"
        )
    )
    if context.is_offline_mode():
        op.execute(
            "-- WARNING: JSON and variant size backfill requires this revision to run online."
        )
    else:
        connection = op.get_bind()
        _convert_translation_sizes(connection, source, target)
        _convert_variant_sizes(connection, source, target)


def upgrade() -> None:
    with op.batch_alter_table("supplier_product_submissions") as batch:
        batch.drop_constraint("ck_supplier_product_submissions_size_tier", type_="check")
    _convert_size_tiers("Giant", "XL")
    with op.batch_alter_table("supplier_product_submissions") as batch:
        batch.create_check_constraint(
            "ck_supplier_product_submissions_size_tier",
            "size_tier IS NULL OR size_tier IN ('Small', 'Medium', 'Large', 'XL')",
        )


def downgrade() -> None:
    with op.batch_alter_table("supplier_product_submissions") as batch:
        batch.drop_constraint("ck_supplier_product_submissions_size_tier", type_="check")
    _convert_size_tiers("XL", "Giant")
    with op.batch_alter_table("supplier_product_submissions") as batch:
        batch.create_check_constraint(
            "ck_supplier_product_submissions_size_tier",
            "size_tier IS NULL OR size_tier IN ('Small', 'Medium', 'Large', 'Giant')",
        )
