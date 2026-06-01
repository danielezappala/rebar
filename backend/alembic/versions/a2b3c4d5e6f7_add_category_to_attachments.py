"""add category to attachments

Revision ID: a2b3c4d5e6f7
Revises: f1a2b3c4d5e6
Create Date: 2026-06-02 00:00:00.000000

"""
from typing import Union, Sequence
import sqlalchemy as sa
from alembic import op

revision: str = 'a2b3c4d5e6f7'
down_revision: Union[str, Sequence[str], None] = 'f1a2b3c4d5e6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'attachments',
        sa.Column('category', sa.String(), nullable=True),
    )
    op.create_index('ix_attachments_category', 'attachments', ['category'])


def downgrade() -> None:
    op.drop_index('ix_attachments_category', 'attachments')
    op.drop_column('attachments', 'category')
