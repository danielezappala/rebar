from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.job import JobRepository
from app.models.job import Job


class JobService:
    def __init__(self, db: AsyncSession):
        self.repo = JobRepository(db)
        self.db = db

    async def get_job(self, job_id: int) -> Job:
        job = await self.repo.get_by_id(job_id)
        if not job:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job non trovato")
        return job

    async def list_jobs(
        self,
        skip: int = 0,
        limit: int = 20,
        job_status: str | None = None,
        task_name: str | None = None,
    ) -> tuple[list[Job], int]:
        return await self.repo.list_jobs(skip, limit, job_status, task_name)

    async def trigger_export_users(self, created_by_id: int) -> Job:
        from app.tasks.exports import export_users_csv

        job = await self.repo.create(
            task_name="exports.export_users_csv",
            created_by_id=created_by_id,
        )
        await self.db.commit()

        task_result = export_users_csv.delay(job_id=job.id)

        await self.repo.update_celery_task_id(job.id, task_result.id)
        await self.db.commit()

        return await self.repo.get_by_id(job.id)

    async def cancel_job(self, job_id: int) -> Job:
        from app.core.celery import celery

        job = await self.get_job(job_id)
        if job.status not in ("pending", "running"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Non è possibile cancellare un job in stato '{job.status}'",
            )
        if job.celery_task_id:
            celery.control.revoke(job.celery_task_id, terminate=True)

        return await self.repo.update_status(
            job_id,
            status="cancelled",
            completed_at=datetime.now(timezone.utc),
        )
