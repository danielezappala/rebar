import asyncio
import csv
import io

from app.core.celery import celery
from app.tasks.decorators import job_lifecycle


@celery.task(bind=True, name="exports.export_users_csv")
@job_lifecycle
def export_users_csv(self, job_id: int) -> str:
    async def _run() -> str:
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
        from sqlalchemy.pool import NullPool
        from app.core.config import settings
        from app.models.user import User

        engine = create_async_engine(settings.database_url, poolclass=NullPool)
        session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
        async with session_factory() as db:
            result = await db.execute(select(User).order_by(User.id))
            users = result.scalars().all()
        await engine.dispose()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["id", "email", "full_name", "is_active", "is_superuser", "created_at"])
        for u in users:
            writer.writerow([
                u.id,
                u.email,
                u.full_name or "",
                u.is_active,
                u.is_superuser,
                u.created_at.isoformat() if u.created_at else "",
            ])
        return output.getvalue()

    return asyncio.run(_run())
