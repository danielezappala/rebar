import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, Cookie, status
from itsdangerous import SignatureExpired, BadSignature
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.base import get_db
from app.models.user import User, AuthAccount
from app.auth.providers.google import GoogleAuthProvider
from app.auth.password import (
    hash_password, verify_password,
    create_reset_token, verify_reset_token,
)
from app.auth.session import session_manager
from app.auth.dependencies import get_current_user
from app.core.limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth")


class GoogleLoginRequest(BaseModel):
    token: str


@router.post("/login/google")
@limiter.limit("10/minute")
async def login_google(
    request: Request,
    body: GoogleLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    provider = GoogleAuthProvider()
    user_info = await provider.verify_token(body.token)

    stmt = select(AuthAccount).where(
        AuthAccount.provider == "google",
        AuthAccount.provider_subject == user_info.subject,
    )
    result = await db.execute(stmt)
    auth_account = result.scalar_one_or_none()

    if auth_account:
        user_id = auth_account.user_id
    else:
        stmt = select(User).where(User.email == user_info.email)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()

        if not user:
            user = User(
                email=user_info.email,
                full_name=user_info.name,
                avatar_url=user_info.picture,
            )
            db.add(user)
            await db.flush()

        auth_account = AuthAccount(
            user_id=user.id,
            provider="google",
            provider_subject=user_info.subject,
            provider_email=user_info.email,
            provider_name=user_info.name,
            provider_avatar_url=user_info.picture,
        )
        db.add(auth_account)
        user_id = user.id

    await db.commit()

    signed_session_id = session_manager.create_session(user_id)
    response.set_cookie(
        key="session_id",
        value=signed_session_id,
        httponly=True,
        secure=False,  # True in produzione
        samesite="lax",
        max_age=7 * 24 * 3600,
    )

    return {"status": "ok"}


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    permissions = list({p.key for role in current_user.roles for p in role.permissions})
    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "avatar_url": current_user.avatar_url,
        "is_superuser": current_user.is_superuser,
        "roles": [r.key for r in current_user.roles],
        "permissions": permissions,
    }


@router.post("/logout")
async def logout(response: Response, session_id: Optional[str] = Cookie(None)):
    if session_id:
        session_manager.delete_session(session_id)
    response.delete_cookie("session_id")
    return {"status": "ok"}


# ── Email/password login ──────────────────────────────────────────────────────

class EmailLoginRequest(BaseModel):
    email: EmailStr
    password: str


@router.post("/login/email")
@limiter.limit("10/minute")
async def login_email(
    request: Request,
    body: EmailLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()

    if not user or not user.hashed_password or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenziali non valide")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disattivato")

    signed_session_id = session_manager.create_session(user.id)
    response.set_cookie(
        key="session_id",
        value=signed_session_id,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=7 * 24 * 3600,
    )
    return {"status": "ok"}


# ── Password reset ────────────────────────────────────────────────────────────

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    password: str


@router.post("/password/forgot")
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()

    # Always return 200 to prevent email enumeration
    if user and user.is_active:
        token = create_reset_token(user.email)
        from app.core.config import settings
        reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
        try:
            from app.tasks.email_tasks import send_email
            send_email.apply_async(
                args=[
                    user.email,
                    "Reimposta la tua password — Scaffolding",
                    f"""<html><body>
                        <h2>Reimposta la tua password</h2>
                        <p>Clicca il link per impostare una nuova password. Il link scade tra 1 ora.</p>
                        <p><a href="{reset_url}">{reset_url}</a></p>
                        <p>Se non hai richiesto il reset, ignora questa email.</p>
                    </body></html>""",
                    f"Reimposta password: {reset_url} (scade tra 1 ora)",
                ],
                queue="emails",
            )
        except Exception:
            logger.exception("Failed to queue password reset email for %s", user.email)

    return {"status": "ok"}


@router.post("/password/reset")
@limiter.limit("10/minute")
async def reset_password(
    request: Request,
    body: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        email = verify_reset_token(body.token)
    except SignatureExpired:
        raise HTTPException(status_code=400, detail="Link scaduto. Richiedi un nuovo reset.")
    except BadSignature:
        raise HTTPException(status_code=400, detail="Link non valido.")

    if len(body.password) < 8:
        raise HTTPException(status_code=422, detail="La password deve essere di almeno 8 caratteri.")

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="Utente non trovato.")

    user.hashed_password = hash_password(body.password)
    await db.commit()
    return {"status": "ok"}
