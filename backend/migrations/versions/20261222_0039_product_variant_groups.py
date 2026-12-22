"""Allow admin-confirmed products to share one storefront catalog entry."""

from alembic import op
import sqlalchemy as sa


revision = "20261222_0039"
down_revision = "20261218_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "products",
        sa.Column("catalog_parent_id", sa.Uuid(), nullable=True),
    )
    op.create_foreign_key(
        "fk_products_catalog_parent_id_products",
        "products",
        "products",
        ["catalog_parent_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_products_catalog_parent_id",
        "products",
        ["catalog_parent_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_products_catalog_parent_id", table_name="products")
    op.drop_constraint("fk_products_catalog_parent_id_products", "products", type_="foreignkey")
    op.drop_column("products", "catalog_parent_id")
