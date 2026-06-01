from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.auth.dependencies import require_permission
from app.models.user import User
from app.services.user import UserService
from app.schemas.user import UserResponse, UserListResponse, UserUpdate, MeUpdate, AssignRoleRequest, ChangePasswordRequest
from app.auth.dependencies import get_current_user
from app.audit import audit_log

router = APIRouter()


@router.get("/me", response_model=UserResponse)
async def get_me(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = UserService(db)
    return UserResponse.model_validate(await service.get_user(current_user.id))


@router.patch("/me", response_model=UserResponse)
async def update_me(
    data: MeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = UserService(db)
    user = await service.update_user(
        current_user.id,
        UserUpdate(full_name=data.full_name, avatar_url=data.avatar_url),
    )
    await db.commit()
    return UserResponse.model_validate(user)


@router.post("/me/change-password", status_code=204)
async def change_password(
    data: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from fastapi import HTTPException, status
    from app.auth.password import verify_password, hash_password

    if len(data.new_password) < 8:
        raise HTTPException(status_code=422, detail="La password deve essere di almeno 8 caratteri.")

    if current_user.hashed_password:
        if not verify_password(data.current_password, current_user.hashed_password):
            raise HTTPException(status_code=400, detail="Password attuale non corretta.")

    current_user.hashed_password = hash_password(data.new_password)
    await db.commit()


@router.get("", response_model=UserListResponse)
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("users.read")),
):
    service = UserService(db)
    users, total = await service.list_users(skip, limit, search)
    return UserListResponse(
        items=[UserResponse.model_validate(u) for u in users],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("users.read")),
):
    service = UserService(db)
    user = await service.get_user(user_id)
    return UserResponse.model_validate(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("users.write")),
):
    service = UserService(db)
    user_before = await service.get_user(user_id)
    update_data = data.model_dump(exclude_unset=True)
    before = {k: getattr(user_before, k) for k in update_data}

    user = await service.update_user(user_id, data)
    after = {k: getattr(user, k) for k in update_data}

    await audit_log(
        db, current_user, "users.update", "user",
        entity_id=user.id, entity_label=user.email,
        changes={"before": before, "after": after},
    )
    await db.commit()
    return UserResponse.model_validate(user)


@router.delete("/{user_id}", response_model=UserResponse)
async def deactivate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("users.delete")),
):
    service = UserService(db)
    user = await service.deactivate_user(user_id)
    await audit_log(
        db, current_user, "users.deactivate", "user",
        entity_id=user.id, entity_label=user.email,
        changes={"before": {"is_active": True}, "after": {"is_active": False}},
    )
    await db.commit()
    return UserResponse.model_validate(user)


@router.post("/{user_id}/roles", response_model=UserResponse)
async def assign_role_to_user(
    user_id: int,
    body: AssignRoleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("users.write")),
):
    service = UserService(db)
    user = await service.assign_role(user_id, body.role_key)
    await audit_log(
        db, current_user, "users.role_assign", "user",
        entity_id=user_id, entity_label=user.email,
        changes={"after": {"role_key": body.role_key}},
    )
    await db.commit()
    return UserResponse.model_validate(user)


@router.delete("/{user_id}/roles/{role_key}", response_model=UserResponse)
async def revoke_role_from_user(
    user_id: int,
    role_key: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("users.write")),
):
    service = UserService(db)
    user = await service.revoke_role(user_id, role_key)
    await audit_log(
        db, current_user, "users.role_revoke", "user",
        entity_id=user_id, entity_label=user.email,
        changes={"before": {"role_key": role_key}},
    )
    await db.commit()
    return UserResponse.model_validate(user)
