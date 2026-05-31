import sys
import time
import asyncio

from fastapi import APIRouter, Depends
from sqlalchemy import text
from redis.asyncio import Redis as AsyncRedis

from app.auth.dependencies import require_permission
from app.models.user import User
from app.core.config import settings
from app.core.celery import celery
from app.core.startup import process_start_time
from app.db.base import engine
from app.schemas.system import SystemInfoResponse, CeleryWorkerInfo

router = APIRouter()


def _format_uptime(seconds: int) -> str:
    days, remainder = divmod(seconds, 86400)
    hours, remainder = divmod(remainder, 3600)
    minutes = remainder // 60
    parts = []
    if days:
        parts.append(f"{days}d")
    if hours:
        parts.append(f"{hours}h")
    parts.append(f"{minutes}m")
    return " ".join(parts)


def _get_celery_workers() -> list[CeleryWorkerInfo]:
    try:
        inspector = celery.control.inspect(timeout=3.0)
        active_queues = inspector.active_queues() or {}
        result = []
        for worker_name, queues in active_queues.items():
            queue_names = [q["name"] for q in queues] if queues else []
            result.append(CeleryWorkerInfo(worker_name=worker_name, queues=queue_names))
        return result
    except Exception:
        return []


@router.get("/info", response_model=SystemInfoResponse)
async def system_info(_: User = Depends(require_permission("system.read"))):
    db_status = "ok"
    db_version = "?"
    db_name = "?"
    try:
        async with engine.connect() as conn:
            row = (await conn.execute(
                text("SELECT current_setting('server_version'), current_database()")
            )).fetchone()
            if row:
                db_version, db_name = row[0], row[1]
    except Exception:
        db_status = "error"

    redis_status = "ok"
    redis_version = "?"
    try:
        r = AsyncRedis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, db=0)
        info = await r.info("server")
        redis_version = info.get("redis_version", "?")
        await r.aclose()
    except Exception:
        redis_status = "error"

    loop = asyncio.get_event_loop()
    workers = await loop.run_in_executor(None, _get_celery_workers)

    uptime_s = int(time.time() - process_start_time)

    return SystemInfoResponse(
        app_name=settings.PROJECT_NAME,
        app_version=settings.APP_VERSION,
        python_version=sys.version.split()[0],
        environment=settings.ENVIRONMENT,
        db_status=db_status,
        db_version=db_version,
        db_name=db_name,
        redis_status=redis_status,
        redis_version=redis_version,
        workers=workers,
        workers_count=len(workers),
        uptime_seconds=uptime_s,
        uptime_human=_format_uptime(uptime_s),
    )
