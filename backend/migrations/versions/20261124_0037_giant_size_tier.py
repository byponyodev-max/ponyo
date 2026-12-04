"""Replace the XL size tier with Giant."""

import copy
from alembic import context, op
import sqlalchemy as sa


revision = "20261124_0037"
down_revision = "20261123_0036"
branch_labels = None
depends_on = None


def _convert_json_sizes(connection, table_name: str, column_name: str, target: str) -> None:
    table = sa.table(
        table_name,
        sa.column("id", sa.Uuid()),
        sa.column(column_name, sa.JSON()),
    )
    for row in connection.execute(sa.select(table.c.id, table.c[column_name])).mappings():
        value = row[column_name]
        if not isinstance(value, dict):
            continue
        updated = copy.deepcopy(value)
        if isinstance(updated.get("sizeTier"), str) and updated["sizeTier"].casefold() == "xl":
            updated["sizeTier"] = target
        if isinstance(updated.get("productType"), str) and updated["productType"].strip().casefold() == "xl plush":
            updated["productType"] = "Giant Plush" if target == "Giant" else "XL Plush"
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
                        and option["value"].casefold() == "xl"
                    ):
                        option["value"] = target
        if updated != value:
            connection.execute(
                table.update().where(table.c.id == row["id"]).values({column_name: updated})
            )


def _convert_variant_sizes(connection, target: str) -> None:
    variants = sa.table(
        "product_variants",
        sa.column("id", sa.Uuid()),
        sa.column("title", sa.String()),
        sa.column("options", sa.JSON()),
    )
    for row in connection.execute(
        sa.select(variants.c.id, variants.c.title, variants.c.options)
    ).mappings():
        title = (
            target
            if isinstance(row["title"], str) and row["title"].casefold() == "xl"
            else row["title"]
        )
        options = row["options"]
        updated_options = dict(options) if isinstance(options, dict) else options
        changed = title != row["title"]
        if isinstance(updated_options, dict):
            for key, value in updated_options.items():
                if key.casefold() == "size" and isinstance(value, str) and value.casefold() == "xl":
                    updated_options[key] = target
                    changed = True
        if changed:
            connection.execute(
                variants.update()
                .where(variants.c.id == row["id"])
                .values(title=title, options=updated_options)
            )


def upgrade() -> None:
    connection = op.get_bind()
    for table_name in ("products", "supplier_product_submissions"):
        op.execute(
            sa.text(
                f"UPDATE {table_name} SET size_tier = 'Giant' "
                "WHERE lower(trim(size_tier)) = 'xl'"
            )
        )
    op.execute(
        sa.text(
            "UPDATE products SET product_type = 'Giant Plush' "
            "WHERE lower(trim(product_type)) = 'xl plush'"
        )
    )
    op.execute(
        sa.text(
            "UPDATE supplier_product_submissions SET product_type = 'Giant Plush' "
            "WHERE lower(trim(product_type)) = 'xl plush'"
        )
    )
    if context.is_offline_mode():
        op.execute(
            "-- WARNING: JSON and variant size backfill requires this revision to run online."
        )
    else:
        _convert_json_sizes(connection, "product_translations", "fields", "Giant")
        _convert_variant_sizes(connection, "Giant")
    op.create_check_constraint(
        "ck_supplier_product_submissions_size_tier",
        "supplier_product_submissions",
        "size_tier IS NULL OR size_tier IN ('Small', 'Medium', 'Large', 'Giant')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_supplier_product_submissions_size_tier",
        "supplier_product_submissions",
        type_="check",
    )
    connection = op.get_bind()
    for table_name in ("products", "supplier_product_submissions"):
        op.execute(
            sa.text(
                f"UPDATE {table_name} SET size_tier = 'XL' "
                "WHERE lower(trim(size_tier)) = 'giant'"
            )
        )
    op.execute(
        sa.text(
            "UPDATE products SET product_type = 'XL Plush' "
            "WHERE lower(trim(product_type)) = 'giant plush'"
        )
    )
    op.execute(
        sa.text(
            "UPDATE supplier_product_submissions SET product_type = 'XL Plush' "
            "WHERE lower(trim(product_type)) = 'giant plush'"
        )
    )
    if context.is_offline_mode():
        op.execute(
            "-- WARNING: JSON and variant size backfill requires this revision to run online."
        )
    else:
        _convert_json_sizes(connection, "product_translations", "fields", "XL")
        _convert_variant_sizes(connection, "XL")
