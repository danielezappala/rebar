from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.user import UserRepository
from app.repositories.role import RoleRepository
from app.models.user import User
from app.schemas.user import UserUpdate


class UserService:
    def __init__(self, db: AsyncSession):
        self.user_repo = UserRepository(db)
        self.role_repo = RoleRepository(db)

    async def get_user(self, user_id: int) -> User:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utente non trovato")
        return user

    async def list_users(self, skip: int = 0, limit: int = 20, search: str | None = None):
        return await self.user_repo.list_users(skip, limit, search)

    async def update_user(self, user_id: int, data: UserUpdate) -> User:
        user = await self.get_user(user_id)
        update_data = data.model_dump(exclude_unset=True)
        return await self.user_repo.update(user, **update_data)

    async def deactivate_user(self, user_id: int) -> User:
        user = await self.get_user(user_id)
        return await self.user_repo.update(user, is_active=False)

    async def assign_role(self, user_id: int, role_key: str) -> User:
        await self.get_user(user_id)
        role = await self.role_repo.get_by_key(role_key)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Ruolo '{role_key}' non trovato",
            )
        await self.user_repo.assign_role(user_id, role.id)
        return await self.user_repo.get_by_id(user_id)

    async def revoke_role(self, user_id: int, role_key: str) -> User:
        await self.get_user(user_id)
        role = await self.role_repo.get_by_key(role_key)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Ruolo '{role_key}' non trovato",
            )
        await self.user_repo.revoke_role(user_id, role.id)
        return await self.user_repo.get_by_id(user_id)
