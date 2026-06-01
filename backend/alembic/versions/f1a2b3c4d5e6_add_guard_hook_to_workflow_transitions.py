"""add guard_hook to workflow_transitions

Revision ID: f1a2b3c4d5e6
Revises: c3d7e2b91a45
Create Date: 2026-06-01 00:00:00.000000

"""
from typing import Union, Sequence
import sqlalchemy as sa
from alembic import op

revision: str = 'f1a2b3c4d5e6'
down_revision: Union[str, Sequence[str], None] = 'c3d7e2b91a45'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'workflow_transitions',
        sa.Column('guard_hook', sa.String(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('workflow_transitions', 'guard_hook')
