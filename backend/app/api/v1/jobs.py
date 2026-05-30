from typing import Optional
from fastapi import APIRouter, Depends, Query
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
