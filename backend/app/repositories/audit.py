from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.audit import AuditEvent


class AuditRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_events(
        self,
        skip: int = 0,
        limit: int = 20,
        actor_id: int | None = None,
        action: str | None = None,
        entity_type: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
    ) -> tuple[list[AuditEvent], int]:
        query = select(AuditEvent)
        count_query = select(func.count()).select_from(AuditEvent)

        if actor_id is not None:
            query = query.where(AuditEvent.actor_id == actor_id)
            count_query = count_query.where(AuditEvent.actor_id == actor_id)
        if action:
            query = query.where(AuditEvent.action == action)
            count_query = count_query.where(AuditEvent.action == action)
        if entity_type:
            query = query.where(AuditEvent.entity_type == entity_type)
            count_query = count_query.where(AuditEvent.entity_type == entity_type)
        if date_from:
            query = query.where(AuditEvent.created_at >= date_from)
            count_query = count_query.where(AuditEvent.created_at >= date_from)
        if date_to:
            query = query.where(AuditEvent.created_at <= date_to)
            count_query = count_query.where(AuditEvent.created_at <= date_to)

        total = (await self.db.execute(count_query)).scalar_one()
        events = (
            await self.db.execute(
                query.offset(skip).limit(limit).order_by(AuditEvent.created_at.desc())
            )
        ).scalars().all()

        return list(events), total

    async def get_by_id(self, event_id: int) -> AuditEvent | None:
        result = await self.db.execute(
            select(AuditEvent).where(AuditEvent.id == event_id)
        )
        return result.scalar_one_or_none()
