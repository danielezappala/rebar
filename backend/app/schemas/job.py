from pydantic import BaseModel, ConfigDict
from typing import Optional, Any
from datetime import datetime


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_name: str
    status: str
    celery_task_id: Optional[str] = None
    created_by: Optional[int] = None
    creator_email: Optional[str] = None
    created_at: datetime
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    result: Optional[Any] = None
    error: Optional[str] = None


class JobListResponse(BaseModel):
    items: list[JobResponse]
    total: int
    skip: int
    limit: int


class TriggerJobResponse(BaseModel):
    job_id: int
    message: str = "Job avviato"
