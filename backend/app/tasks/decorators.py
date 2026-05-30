import asyncio
import functools
from datetime import datetime, timezone


def job_lifecycle(func):
    """
    Wraps a Celery task (bind=True) to update the Job record lifecycle.
    Expects the task to receive `job_id` as a kwarg.
    The caller (API service) must create the Job record with status=pending before calling .delay().
    """
    @functools.wraps(func)
    def wrapper(self, *args, **kwargs):
        job_id = kwargs.get("job_id") or (args[0] if args else None)

        async def _update(status: str, **fields):
            from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
            from sqlalchemy.pool import NullPool
            from app.core.config import settings
            from app.models.job import Job

            engine = create_async_engine(settings.database_url, poolclass=NullPool)
            session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
            async with session_factory() as db:
                job = await db.get(Job, job_id)
                if job:
                    job.status = status
                    for k, v in fields.items():
                        setattr(job, k, v)
                    await db.commit()
            await engine.dispose()

        if job_id:
            asyncio.run(_update(
                "running",
                started_at=datetime.now(timezone.utc),
                celery_task_id=self.request.id,
            ))

        try:
            result = func(self, *args, **kwargs)
            if job_id:
                asyncio.run(_update(
                    "success",
                    completed_at=datetime.now(timezone.utc),
                    result=result,
                ))
            return result
        except Exception as exc:
            if job_id:
                asyncio.run(_update(
                    "failed",
                    completed_at=datetime.now(timezone.utc),
                    error=str(exc),
                ))
            raise

    return wrapper
