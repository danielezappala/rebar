from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text
from redis.asyncio import Redis as AsyncRedis

from app.db.base import engine
from app.core.config import settings

router = APIRouter(prefix="/health")


@router.get("")
async def health_live():
    return {"status": "ok"}


@router.get("/ready")
async def health_ready():
    checks: dict[str, str] = {}

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        checks["db"] = "ok"
    except Exception:
        checks["db"] = "error"

    try:
        r = AsyncRedis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, db=0)
        await r.ping()
        await r.aclose()
        checks["redis"] = "ok"
    except Exception:
        checks["redis"] = "error"

    all_ok = all(v == "ok" for v in checks.values())
    return JSONResponse(
        content={"status": "ok" if all_ok else "degraded", "checks": checks},
        status_code=200 if all_ok else 503,
    )
