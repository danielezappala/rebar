from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select, func, case
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.auth.dependencies import get_current_user
from app.db.base import get_db
from app.models.user import User
from app.models.rbac import Role
from app.models.job import Job
from app.models.audit import AuditEvent

router = APIRouter()


class JobStats(BaseModel):
    pending: int
    running: int
    success: int
    failed: int
    total_24h: int


class DashboardResponse(BaseModel):
    users_total: int
    users_active: int
    roles_total: int
    jobs: JobStats
    audit_events_24h: int
    recent_audit: list[dict]


@router.get("/", response_model=DashboardResponse)
async def get_dashboard(
    _: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    since_24h = datetime.now(timezone.utc) - timedelta(hours=24)

    users_total, users_active = (await db.execute(
        select(
            func.count(User.id),
            func.sum(case((User.is_active == True, 1), else_=0)),
        )
    )).one()

    roles_total = (await db.execute(select(func.count(Role.id)))).scalar_one()

    job_stats = (await db.execute(
        select(
            func.sum(case((Job.status == "pending", 1), else_=0)),
            func.sum(case((Job.status == "running", 1), else_=0)),
            func.sum(case((Job.status == "success", 1), else_=0)),
            func.sum(case((Job.status == "failed", 1), else_=0)),
            func.count(case((Job.created_at >= since_24h, 1))),
        )
    )).one()

    audit_24h = (await db.execute(
        select(func.count(AuditEvent.id)).where(AuditEvent.created_at >= since_24h)
    )).scalar_one()

    recent_rows = (await db.execute(
        select(AuditEvent)
        .order_by(AuditEvent.created_at.desc())
        .limit(5)
    )).scalars().all()

    return DashboardResponse(
        users_total=users_total or 0,
        users_active=int(users_active or 0),
        roles_total=roles_total or 0,
        jobs=JobStats(
            pending=int(job_stats[0] or 0),
            running=int(job_stats[1] or 0),
            success=int(job_stats[2] or 0),
            failed=int(job_stats[3] or 0),
            total_24h=int(job_stats[4] or 0),
        ),
        audit_events_24h=audit_24h or 0,
        recent_audit=[
            {
                "id": e.id,
                "actor_email": e.actor_email,
                "action": e.action,
                "entity_type": e.entity_type,
                "entity_label": e.entity_label,
                "created_at": e.created_at.isoformat(),
            }
            for e in recent_rows
        ],
    )
