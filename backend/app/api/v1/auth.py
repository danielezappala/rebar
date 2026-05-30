from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Response, Cookie
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.db.base import get_db
from app.models.user import User, AuthAccount
from app.auth.providers.google import GoogleAuthProvider
from app.auth.session import session_manager
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/auth")


class GoogleLoginRequest(BaseModel):
    token: str


@router.post("/login/google")
async def login_google(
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
