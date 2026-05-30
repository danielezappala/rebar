from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.auth.dependencies import require_permission
from app.models.user import User
from app.repositories.audit import AuditRepository
from app.schemas.audit import AuditEventResponse, AuditEventListResponse

router = APIRouter()


@router.get("", response_model=AuditEventListResponse)
async def list_audit_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    actor_id: Optional[int] = Query(None),
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("audit.read")),
):
    repo = AuditRepository(db)
    events, total = await repo.list_events(skip, limit, actor_id, action, entity_type, date_from, date_to)
    return AuditEventListResponse(
        items=[AuditEventResponse.model_validate(e) for e in events],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{event_id}", response_model=AuditEventResponse)
async def get_audit_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("audit.read")),
):
    repo = AuditRepository(db)
    event = await repo.get_by_id(event_id)
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento non trovato")
    return AuditEventResponse.model_validate(event)
