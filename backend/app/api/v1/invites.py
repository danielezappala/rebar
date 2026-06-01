"""User invite flow:
  POST /invites          — admin sends an invite email
  POST /invites/accept   — invitee sets name + password and gets a session
"""
import logging

from fastapi import APIRouter, Depends, HTTPException, Response, status
from itsdangerous import SignatureExpired, BadSignature
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_permission
from app.auth.password import create_reset_token, verify_reset_token, hash_password
from app.auth.session import session_manager
from app.core.config import settings
from app.db.base import get_db
from app.models.user import User

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/invites")

INVITE_SALT = "user-invite"


def _invite_token(email: str) -> str:
    from itsdangerous import URLSafeTimedSerializer
    s = URLSafeTimedSerializer(settings.SESSION_SECRET_KEY, salt=INVITE_SALT)
    return s.dumps(email)


def _verify_invite_token(token: str) -> str:
    from itsdangerous import URLSafeTimedSerializer
    s = URLSafeTimedSerializer(settings.SESSION_SECRET_KEY, salt=INVITE_SALT)
    return s.loads(token, max_age=7 * 24 * 3600)  # 7 days


class InviteRequest(BaseModel):
    email: EmailStr


class AcceptInviteRequest(BaseModel):
    token: str
    full_name: str
    password: str


@router.post("", status_code=202)
async def send_invite(
    body: InviteRequest,
    db: AsyncSession = Depends(get_db),
    _=Depends(require_permission("users.invite")),
):
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Utente già registrato con questa email.")

    token = _invite_token(body.email)
    invite_url = f"{settings.FRONTEND_URL}/accept-invite?token={token}"

    try:
        from app.tasks.email_tasks import send_email
        send_email.apply_async(
            args=[
                body.email,
                f"Sei stato invitato su {settings.PROJECT_NAME}",
                f"""<html><body>
                    <h2>Benvenuto su {settings.PROJECT_NAME}</h2>
                    <p>Sei stato invitato a unirti alla piattaforma. Clicca il link per creare il tuo account.</p>
                    <p><a href="{invite_url}">{invite_url}</a></p>
                    <p>Il link scade tra 7 giorni.</p>
                </body></html>""",
                f"Crea il tuo account: {invite_url}",
            ],
            queue="emails",
        )
    except Exception:
        logger.exception("Failed to queue invite email to %s", body.email)

    return {"status": "invited", "email": body.email}


@router.post("/accept")
async def accept_invite(
    body: AcceptInviteRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    try:
        email = _verify_invite_token(body.token)
    except SignatureExpired:
        raise HTTPException(status_code=400, detail="Invito scaduto. Richiedi un nuovo invito.")
    except BadSignature:
        raise HTTPException(status_code=400, detail="Link non valido.")

    if len(body.password) < 8:
        raise HTTPException(status_code=422, detail="La password deve essere di almeno 8 caratteri.")
    if not body.full_name.strip():
        raise HTTPException(status_code=422, detail="Il nome è obbligatorio.")

    existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Account già attivato.")

    user = User(
        email=email,
        full_name=body.full_name.strip(),
        is_active=True,
        hashed_password=hash_password(body.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    signed = session_manager.create_session(user.id)
    response.set_cookie(
        key="session_id", value=signed,
        httponly=True, secure=False, samesite="lax",
        max_age=7 * 24 * 3600,
    )
    return {"status": "ok", "email": user.email}
