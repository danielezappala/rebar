from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.models.user import User
from app.models.rbac import Role, user_roles


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: int) -> User | None:
        result = await self.db.execute(
            select(User)
            .where(User.id == user_id)
            .options(selectinload(User.roles).selectinload(Role.permissions))
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(
            select(User).where(User.email == email)
        )
        return result.scalar_one_or_none()

    async def list_users(
        self, skip: int = 0, limit: int = 20, search: str | None = None
    ) -> tuple[list[User], int]:
        query = select(User).options(selectinload(User.roles))
        count_query = select(func.count()).select_from(User)

        if search:
            condition = User.email.ilike(f"%{search}%") | User.full_name.ilike(f"%{search}%")
            query = query.where(condition)
            count_query = count_query.where(condition)

        total = (await self.db.execute(count_query)).scalar_one()
        users = (
            await self.db.execute(query.offset(skip).limit(limit).order_by(User.created_at.desc()))
        ).scalars().all()

        return list(users), total

    async def update(self, user: User, **kwargs) -> User:
        for key, value in kwargs.items():
            setattr(user, key, value)
        await self.db.flush()
        return await self.get_by_id(user.id)

    async def assign_role(self, user_id: int, role_id: int) -> None:
        stmt = (
            pg_insert(user_roles)
            .values(user_id=user_id, role_id=role_id)
            .on_conflict_do_nothing()
        )
        await self.db.execute(stmt)
        await self.db.flush()

    async def revoke_role(self, user_id: int, role_id: int) -> None:
        from sqlalchemy import delete
        await self.db.execute(
            delete(user_roles).where(
                user_roles.c.user_id == user_id,
                user_roles.c.role_id == role_id,
            )
        )
        await self.db.flush()
