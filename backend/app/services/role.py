from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.role import RoleRepository
from app.models.rbac import Role, Permission
from app.schemas.role import RoleCreate, RoleUpdate


class RoleService:
    def __init__(self, db: AsyncSession):
        self.repo = RoleRepository(db)

    async def get_role(self, role_id: int) -> Role:
        role = await self.repo.get_by_id(role_id)
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ruolo non trovato")
        return role

    async def list_roles(self, skip: int = 0, limit: int = 100):
        return await self.repo.list_roles(skip, limit)

    async def create_role(self, data: RoleCreate) -> Role:
        existing = await self.repo.get_by_key(data.key)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Ruolo con key '{data.key}' già esistente",
            )
        return await self.repo.create(data)

    async def update_role(self, role_id: int, data: RoleUpdate) -> Role:
        role = await self.get_role(role_id)
        update_data = data.model_dump(exclude_unset=True)
        return await self.repo.update(role, **update_data)

    async def delete_role(self, role_id: int) -> None:
        role = await self.get_role(role_id)
        if role.is_system_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="I ruoli di sistema non possono essere eliminati",
            )
        await self.repo.delete(role)

    async def assign_permission(self, role_id: int, permission_key: str) -> Role:
        role = await self.get_role(role_id)
        permission = await self.repo.get_permission_by_key(permission_key)
        if not permission:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Permesso '{permission_key}' non trovato",
            )
        await self.repo.assign_permission(role.id, permission.id)
        return await self.repo.get_by_id(role_id)

    async def revoke_permission(self, role_id: int, permission_key: str) -> Role:
        role = await self.get_role(role_id)
        permission = await self.repo.get_permission_by_key(permission_key)
        if not permission:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Permesso '{permission_key}' non trovato",
            )
        await self.repo.revoke_permission(role.id, permission.id)
        return await self.repo.get_by_id(role_id)

    async def list_permissions(self) -> list[Permission]:
        return await self.repo.list_permissions()
