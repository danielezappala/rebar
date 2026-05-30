from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from datetime import datetime, timezone

from app.models.job import Job
from app.models.user import User


class JobRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, task_name: str, created_by_id: int | None) -> Job:
        job = Job(task_name=task_name, status="pending", created_by=created_by_id)
        self.db.add(job)
        await self.db.flush()
        return job

    async def get_by_id(self, job_id: int) -> Job | None:
        result = await self.db.execute(
            select(Job)
            .where(Job.id == job_id)
            .options(selectinload(Job.creator))
        )
        return result.scalar_one_or_none()

    async def list_jobs(
        self,
        skip: int = 0,
        limit: int = 20,
        status: str | None = None,
        task_name: str | None = None,
    ) -> tuple[list[Job], int]:
        query = select(Job).options(selectinload(Job.creator))
        count_query = select(func.count()).select_from(Job)

        if status:
            query = query.where(Job.status == status)
            count_query = count_query.where(Job.status == status)
        if task_name:
            query = query.where(Job.task_name == task_name)
            count_query = count_query.where(Job.task_name == task_name)

        total = (await self.db.execute(count_query)).scalar_one()
        jobs = (
            await self.db.execute(
                query.offset(skip).limit(limit).order_by(Job.created_at.desc())
            )
        ).scalars().all()

        return list(jobs), total

    async def update_celery_task_id(self, job_id: int, celery_task_id: str) -> None:
        job = await self.db.get(Job, job_id)
        if job:
            job.celery_task_id = celery_task_id
            await self.db.flush()

    async def update_status(
        self,
        job_id: int,
        status: str,
        completed_at: datetime | None = None,
    ) -> Job | None:
        job = await self.db.get(Job, job_id)
        if job:
            job.status = status
            if completed_at:
                job.completed_at = completed_at
            await self.db.flush()
        return job
