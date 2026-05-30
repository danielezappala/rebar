import re
from fastapi import APIRouter, Depends
from pydantic import BaseModel, field_validator

from app.auth.dependencies import require_permission
from app.models.user import User
from app.services.email import EmailService

router = APIRouter()


class TestEmailRequest(BaseModel):
    to: str

    @field_validator("to")
    @classmethod
    def validate_email(cls, v: str) -> str:
        if not re.match(r"[^@]+@[^@]+\.[^@]+", v):
            raise ValueError("Indirizzo email non valido")
        return v.strip().lower()


@router.get("/status")
async def notifications_status(
    _: User = Depends(require_permission("notifications.send")),
):
    service = EmailService()
    return service.get_status()


@router.post("/test-email")
async def send_test_email(
    body: TestEmailRequest,
    _: User = Depends(require_permission("notifications.send")),
):
    service = EmailService()
    return service.send_test_email(body.to)
