import asyncio
import json
from typing import Optional, AsyncGenerator

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.auth.dependencies import get_current_user, require_permission
from app.models.user import User
from app.models.job import Job
from app.services.job import JobService
from app.schemas.job import JobResponse, JobListResponse, TriggerJobResponse
from app.audit import audit_log

router = APIRouter()


def _serialize(job: Job) -> JobResponse:
    return JobResponse(
        id=job.id,
        task_name=job.task_name,
        status=job.status,
        celery_task_id=job.celery_task_id,
        created_by=job.created_by,
        creator_email=job.creator.email if job.creator else None,
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
        result=job.result,
        error=job.error,
    )


@router.get("", response_model=JobListResponse)
async def list_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[str] = Query(None),
    task_name: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("jobs.read")),
):
    service = JobService(db)
    jobs, total = await service.list_jobs(skip, limit, status, task_name)
    return JobListResponse(
        items=[_serialize(j) for j in jobs],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.post("/export-users", response_model=TriggerJobResponse)
async def trigger_export_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("jobs.trigger")),
):
    service = JobService(db)
    job = await service.trigger_export_users(created_by_id=current_user.id)
    await audit_log(
        db, current_user, "jobs.trigger", "job",
        entity_id=job.id, entity_label="exports.export_users_csv",
        changes={"after": {"job_id": job.id}},
    )
    await db.commit()
    return TriggerJobResponse(job_id=job.id)


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("jobs.read")),
):
    service = JobService(db)
    job = await service.get_job(job_id)
    return _serialize(job)


@router.get("/{job_id}/stream")
async def stream_job_status(
    job_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("jobs.read")),
):
    """SSE endpoint — emette lo stato del job ogni 2 secondi finché non è terminale."""
    from app.db.base import engine
    from sqlalchemy.pool import NullPool
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    from app.core.config import settings

    TERMINAL = {"success", "failed", "cancelled"}

    async def event_generator() -> AsyncGenerator[str, None]:
        poll_engine = create_async_engine(settings.database_url, poolclass=NullPool)
        SessionLocal = async_sessionmaker(poll_engine, expire_on_commit=False)
        try:
            while True:
                async with SessionLocal() as session:
                    service = JobService(session)
                    try:
                        job = await service.get_job(job_id)
                    except Exception:
                        yield f"data: {json.dumps({'error': 'not_found'})}\n\n"
                        break
                    payload = {
                        "id": job.id,
                        "status": job.status,
                        "started_at": job.started_at.isoformat() if job.started_at else None,
                        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
                    }
                    yield f"data: {json.dumps(payload)}\n\n"
                    if job.status in TERMINAL:
                        break
                await asyncio.sleep(2)
        finally:
            await poll_engine.dispose()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.delete("/{job_id}/cancel", response_model=JobResponse)
async def cancel_job(
    job_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("jobs.trigger")),
):
    service = JobService(db)
    job = await service.cancel_job(job_id)
    await db.commit()
    return _serialize(job)
