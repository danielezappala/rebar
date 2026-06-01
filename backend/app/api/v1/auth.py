import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, Cookie, status
from fastapi.responses import RedirectResponse
from itsdangerous import SignatureExpired, BadSignature
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.base import get_db
from app.models.user import User, AuthAccount
from app.auth.password import (
    hash_password, verify_password,
    create_reset_token, verify_reset_token,
)
from app.auth.session import session_manager
from app.auth.dependencies import get_current_user
from app.core.config import settings
from app.core.limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth")


def _set_session_cookie(response: Response, user_id: int) -> None:
    signed = session_manager.create_session(user_id)
    response.set_cookie(
        key="session_id",
        value=signed,
        httponly=True,
        secure=settings.ENVIRONMENT not in ("development", "test"),
        samesite="lax",
        max_age=7 * 24 * 3600,
    )


async def _upsert_oidc_user(db: AsyncSession, user_info) -> int:
    """Find or create the application user for an OIDC identity. Returns user_id."""
    stmt = select(AuthAccount).where(
        AuthAccount.provider == user_info.issuer,
        AuthAccount.provider_subject == user_info.subject,
    )
    result = await db.execute(stmt)
    auth_account = result.scalar_one_or_none()

    if auth_account:
        return auth_account.user_id

    # Reconcile by email (safe: admin-triggered, not automatic trust escalation)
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
        provider=user_info.issuer,          # stable issuer URL, not "google"
        provider_subject=user_info.subject,
        provider_email=user_info.email,
        provider_name=user_info.name,
        provider_avatar_url=user_info.picture,
    )
    db.add(auth_account)
    return user.id


# ── OIDC authorization-code + PKCE flow ──────────────────────────────────────

@router.get("/oidc/login")
async def oidc_login(request: Request):
    """Return the provider authorization URL to start the OIDC flow."""
    auth_url, state, verifier = await settings.oidc_client.build_auth_url(
        settings.OIDC_REDIRECT_URI
    )
    session_manager.store_oidc_state(state, verifier)
    return {"auth_url": auth_url}


@router.get("/oidc/callback")
async def oidc_callback(
    request: Request,
    code: str,
    state: str,
    db: AsyncSession = Depends(get_db),
):
    """Handle the OIDC provider redirect, exchange code, create session."""
    state_data = session_manager.consume_oidc_state(state)
    if not state_data:
        raise HTTPException(status_code=400, detail="OAuth state non valido o scaduto")

    try:
        token_response = await settings.oidc_client.exchange_code(
            code=code,
            code_verifier=state_data["verifier"],
            redirect_uri=settings.OIDC_REDIRECT_URI,
        )
        user_info = await settings.oidc_client.validate_id_token(token_response.id_token)
    except ValueError as exc:
        logger.warning("OIDC callback error: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc))

    user_id = await _upsert_oidc_user(db, user_info)
    await db.commit()

    redirect = RedirectResponse(url=settings.FRONTEND_URL, status_code=302)
    _set_session_cookie(redirect, user_id)
    return redirect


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

    _set_session_cookie(response, user.id)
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
