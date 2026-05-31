"""add hashed_password to users

Revision ID: a4c9e1f73b20
Revises: 8bd6a45b9278
Create Date: 2026-05-31

"""
from typing import Sequence, Union
import sqlalchemy as sa
from alembic import op

revision: str = 'a4c9e1f73b20'
down_revision: Union[str, Sequence[str], None] = '8bd6a45b9278'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('hashed_password', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'hashed_password')
