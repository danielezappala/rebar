from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.auth.dependencies import require_permission
from app.models.user import User
from app.services.role import RoleService
from app.schemas.role import (
    RoleCreate,
    RoleUpdate,
    RoleResponse,
    RoleListResponse,
    PermissionResponse,
    AssignPermissionRequest,
)
from app.audit import audit_log

router = APIRouter()
permissions_router = APIRouter()


@router.get("", response_model=RoleListResponse)
async def list_roles(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("roles.read")),
):
    service = RoleService(db)
    roles, total = await service.list_roles()
    return RoleListResponse(items=[RoleResponse.model_validate(r) for r in roles], total=total)


@router.post("", response_model=RoleResponse, status_code=201)
async def create_role(
    data: RoleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles.write")),
):
    service = RoleService(db)
    role = await service.create_role(data)
    await audit_log(
        db, current_user, "roles.create", "role",
        entity_id=role.id, entity_label=role.key,
        changes={"after": {"key": role.key, "name": role.name, "description": role.description}},
    )
    await db.commit()
    return RoleResponse.model_validate(role)


@router.get("/{role_id}", response_model=RoleResponse)
async def get_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("roles.read")),
):
    service = RoleService(db)
    role = await service.get_role(role_id)
    return RoleResponse.model_validate(role)


@router.put("/{role_id}", response_model=RoleResponse)
async def update_role(
    role_id: int,
    data: RoleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles.write")),
):
    service = RoleService(db)
    role_before = await service.get_role(role_id)
    update_data = data.model_dump(exclude_unset=True)
    before = {k: getattr(role_before, k) for k in update_data}

    role = await service.update_role(role_id, data)
    after = {k: getattr(role, k) for k in update_data}

    await audit_log(
        db, current_user, "roles.update", "role",
        entity_id=role.id, entity_label=role.key,
        changes={"before": before, "after": after},
    )
    await db.commit()
    return RoleResponse.model_validate(role)


@router.delete("/{role_id}", status_code=204)
async def delete_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles.write")),
):
    service = RoleService(db)
    role = await service.get_role(role_id)
    await service.delete_role(role_id)
    await audit_log(
        db, current_user, "roles.delete", "role",
        entity_id=role_id, entity_label=role.key,
        changes={"before": {"key": role.key, "name": role.name}},
    )
    await db.commit()


@router.post("/{role_id}/permissions", response_model=RoleResponse)
async def assign_permission_to_role(
    role_id: int,
    body: AssignPermissionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles.write")),
):
    service = RoleService(db)
    role = await service.assign_permission(role_id, body.permission_key)
    await audit_log(
        db, current_user, "roles.permission_assign", "role",
        entity_id=role_id, entity_label=role.key,
        changes={"after": {"permission_key": body.permission_key}},
    )
    await db.commit()
    return RoleResponse.model_validate(role)


@router.delete("/{role_id}/permissions/{permission_key}", response_model=RoleResponse)
async def revoke_permission_from_role(
    role_id: int,
    permission_key: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles.write")),
):
    service = RoleService(db)
    role = await service.revoke_permission(role_id, permission_key)
    await audit_log(
        db, current_user, "roles.permission_revoke", "role",
        entity_id=role_id, entity_label=role.key,
        changes={"before": {"permission_key": permission_key}},
    )
    await db.commit()
    return RoleResponse.model_validate(role)


@permissions_router.get("", response_model=list[PermissionResponse])
async def list_all_permissions(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("roles.read")),
):
    service = RoleService(db)
    perms = await service.list_permissions()
    return [PermissionResponse.model_validate(p) for p in perms]
