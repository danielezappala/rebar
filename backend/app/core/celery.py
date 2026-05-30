from celery import Celery
from app.core.config import settings

celery = Celery(
    "app",
    broker=f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/0",
    backend=f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/1",
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_default_queue="default",
    task_routes={
        "exports.*": {"queue": "exports"},
        "emails.*": {"queue": "emails"},
        "maintenance.*": {"queue": "maintenance"},
        "workflows.*": {"queue": "default"},
    },
    include=["app.tasks.exports", "app.tasks.email_tasks"],
)
