"""Add guest preorder deadline reminder subscriptions."""

from alembic import op
import sqlalchemy as sa


revision = "20261218_0038"
down_revision = "20261124_0037"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "product_preorder_reminders",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("product_id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("product_id", "email", name="uq_product_preorder_reminders_product_email"),
    )
    op.create_index("ix_product_preorder_reminders_product_id", "product_preorder_reminders", ["product_id"])
    op.create_index("ix_product_preorder_reminders_email", "product_preorder_reminders", ["email"])
    op.create_index(
        "ix_product_preorder_reminders_due",
        "product_preorder_reminders",
        ["active", "sent_at", "product_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_product_preorder_reminders_due", table_name="product_preorder_reminders")
    op.drop_index("ix_product_preorder_reminders_email", table_name="product_preorder_reminders")
    op.drop_index("ix_product_preorder_reminders_product_id", table_name="product_preorder_reminders")
    op.drop_table("product_preorder_reminders")
