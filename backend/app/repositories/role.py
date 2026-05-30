from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete
from sqlalchemy.orm import selectinload
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.models.rbac import Role, Permission, role_permissions
from app.schemas.role import RoleCreate


class RoleRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, role_id: int) -> Role | None:
        result = await self.db.execute(
            select(Role)
            .where(Role.id == role_id)
            .options(selectinload(Role.permissions))
        )
        return result.scalar_one_or_none()

    async def get_by_key(self, key: str) -> Role | None:
        result = await self.db.execute(
            select(Role).where(Role.key == key)
        )
        return result.scalar_one_or_none()

    async def list_roles(self, skip: int = 0, limit: int = 100) -> tuple[list[Role], int]:
        total = (
            await self.db.execute(select(func.count()).select_from(Role))
        ).scalar_one()
        roles = (
            await self.db.execute(
                select(Role)
                .options(selectinload(Role.permissions))
                .offset(skip)
                .limit(limit)
                .order_by(Role.key)
            )
        ).scalars().all()
        return list(roles), total

    async def create(self, data: RoleCreate) -> Role:
        role = Role(
            key=data.key,
            name=data.name,
            description=data.description,
            is_system_role=data.is_system_role,
        )
        self.db.add(role)
        await self.db.flush()
        return await self.get_by_id(role.id)

    async def update(self, role: Role, **kwargs) -> Role:
        for key, value in kwargs.items():
            setattr(role, key, value)
        await self.db.flush()
        return await self.get_by_id(role.id)

    async def delete(self, role: Role) -> None:
        await self.db.delete(role)
        await self.db.flush()

    async def assign_permission(self, role_id: int, permission_id: int) -> None:
        stmt = (
            pg_insert(role_permissions)
            .values(role_id=role_id, permission_id=permission_id)
            .on_conflict_do_nothing()
        )
        await self.db.execute(stmt)
        await self.db.flush()

    async def revoke_permission(self, role_id: int, permission_id: int) -> None:
        await self.db.execute(
            delete(role_permissions).where(
                role_permissions.c.role_id == role_id,
                role_permissions.c.permission_id == permission_id,
            )
        )
        await self.db.flush()

    async def get_permission_by_key(self, key: str) -> Permission | None:
        result = await self.db.execute(
            select(Permission).where(Permission.key == key)
        )
        return result.scalar_one_or_none()

    async def list_permissions(self) -> list[Permission]:
        result = await self.db.execute(
            select(Permission).order_by(Permission.key)
        )
        return list(result.scalars().all())
