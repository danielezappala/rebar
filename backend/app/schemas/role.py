from typing import Optional
from pydantic import BaseModel, ConfigDict


class PermissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    key: str
    description: Optional[str] = None


class RoleBase(BaseModel):
    key: str
    name: str
    description: Optional[str] = None
    is_system_role: bool = False


class RoleCreate(RoleBase):
    pass


class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    key: str
    name: str
    description: Optional[str] = None
    is_system_role: bool
    permissions: list[PermissionResponse] = []


class RoleListResponse(BaseModel):
    items: list[RoleResponse]
    total: int


class AssignPermissionRequest(BaseModel):
    permission_key: str
