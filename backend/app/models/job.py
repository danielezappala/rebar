from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Index
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.base import Base


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    task_name = Column(String, nullable=False, index=True)
    # status values: pending, running, success, failed, cancelled
    status = Column(String, nullable=False, default="pending", index=True)
    celery_task_id = Column(String, index=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    started_at = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))
    result = Column(JSON)
    error = Column(Text)

    creator = relationship("User", foreign_keys=[created_by], lazy="noload")

    __table_args__ = (
        Index("ix_jobs_status_created_at", "status", "created_at"),
    )
