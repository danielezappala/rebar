from pydantic import BaseModel, ConfigDict
from typing import Optional, Any
from datetime import datetime


class AuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: Optional[int] = None
    actor_email: str
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    entity_label: Optional[str] = None
    changes: Optional[Any] = None
    created_at: datetime


class AuditEventListResponse(BaseModel):
    items: list[AuditEventResponse]
    total: int
    skip: int
    limit: int
