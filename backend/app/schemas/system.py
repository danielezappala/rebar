from pydantic import BaseModel


class CeleryWorkerInfo(BaseModel):
    worker_name: str
    queues: list[str]


class SystemInfoResponse(BaseModel):
    app_name: str
    app_version: str
    python_version: str
    environment: str
    db_status: str
    db_version: str
    db_name: str
    redis_status: str
    redis_version: str
    workers: list[CeleryWorkerInfo]
    workers_count: int
    uptime_seconds: int
    uptime_human: str
