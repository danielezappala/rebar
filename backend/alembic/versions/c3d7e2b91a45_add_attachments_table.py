"""add attachments table

Revision ID: c3d7e2b91a45
Revises: a4c9e1f73b20
Create Date: 2026-05-31

"""
from typing import Sequence, Union
import sqlalchemy as sa
from alembic import op

revision: str = 'c3d7e2b91a45'
down_revision: Union[str, Sequence[str], None] = 'a4c9e1f73b20'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'attachments',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('entity_type', sa.String(), nullable=False),
        sa.Column('entity_id', sa.Integer(), nullable=False),
        sa.Column('storage_key', sa.String(), nullable=False),
        sa.Column('filename', sa.String(), nullable=False),
        sa.Column('content_type', sa.String(), nullable=False),
        sa.Column('size_bytes', sa.BigInteger(), nullable=False),
        sa.Column('uploaded_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_attachments_id', 'attachments', ['id'])
    op.create_index('ix_attachments_entity_type', 'attachments', ['entity_type'])
    op.create_index('ix_attachments_entity_id', 'attachments', ['entity_id'])


def downgrade() -> None:
    op.drop_index('ix_attachments_entity_id', table_name='attachments')
    op.drop_index('ix_attachments_entity_type', table_name='attachments')
    op.drop_index('ix_attachments_id', table_name='attachments')
    op.drop_table('attachments')
