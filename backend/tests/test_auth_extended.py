"""Tests for password reset, email login, and invite flows."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_forgot_password_always_200(anon_client: AsyncClient, db_session):
    """Forgot password never reveals whether email exists."""
    r = await anon_client.post(
        "/api/v1/auth/password/forgot",
        json={"email": "nonexistent@example.com"},
    )
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_reset_password_invalid_token(anon_client: AsyncClient):
    r = await anon_client.post(
        "/api/v1/auth/password/reset",
        json={"token": "invalid.token", "password": "newpassword123"},
    )
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_reset_password_short_password(anon_client: AsyncClient):
    from app.auth.password import create_reset_token
    token = create_reset_token("test@example.com")
    r = await anon_client.post(
        "/api/v1/auth/password/reset",
        json={"token": token, "password": "short"},
    )
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_full_password_reset_flow(anon_client: AsyncClient, db_session):
    """Create a user, reset password, login with new password."""
    from app.models.user import User
    user = User(email="resetme@example.com", full_name="Reset User", is_active=True)
    db_session.add(user)
    await db_session.commit()

    from app.auth.password import create_reset_token
    token = create_reset_token("resetme@example.com")

    r = await anon_client.post(
        "/api/v1/auth/password/reset",
        json={"token": token, "password": "newpassword123"},
    )
    assert r.status_code == 200

    r2 = await anon_client.post(
        "/api/v1/auth/login/email",
        json={"email": "resetme@example.com", "password": "newpassword123"},
    )
    assert r2.status_code == 200
    assert "session_id" in r2.cookies


@pytest.mark.asyncio
async def test_email_login_wrong_password(anon_client: AsyncClient, db_session):
    from app.models.user import User
    from app.auth.password import hash_password
    user = User(
        email="loginme@example.com",
        is_active=True,
        hashed_password=hash_password("correctpassword"),
    )
    db_session.add(user)
    await db_session.commit()

    r = await anon_client.post(
        "/api/v1/auth/login/email",
        json={"email": "loginme@example.com", "password": "wrongpassword"},
    )
    assert r.status_code == 401


@pytest.mark.asyncio
async def test_email_login_correct_password(anon_client: AsyncClient, db_session):
    from app.models.user import User
    from app.auth.password import hash_password
    user = User(
        email="correct@example.com",
        is_active=True,
        hashed_password=hash_password("mypassword"),
    )
    db_session.add(user)
    await db_session.commit()

    r = await anon_client.post(
        "/api/v1/auth/login/email",
        json={"email": "correct@example.com", "password": "mypassword"},
    )
    assert r.status_code == 200
    assert "session_id" in r.cookies


@pytest.mark.asyncio
async def test_invite_accept_creates_user(anon_client: AsyncClient, db_session):
    from app.api.v1.invites import _invite_token
    token = _invite_token("newuser@example.com")

    r = await anon_client.post(
        "/api/v1/invites/accept",
        json={"token": token, "full_name": "New User", "password": "password123"},
    )
    assert r.status_code == 200
    assert r.json()["email"] == "newuser@example.com"
    assert "session_id" in r.cookies


@pytest.mark.asyncio
async def test_invite_accept_expired_token(anon_client: AsyncClient):
    r = await anon_client.post(
        "/api/v1/invites/accept",
        json={"token": "bad.token", "full_name": "X", "password": "password123"},
    )
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_invite_accept_short_password(anon_client: AsyncClient):
    from app.api.v1.invites import _invite_token
    token = _invite_token("short@example.com")
    r = await anon_client.post(
        "/api/v1/invites/accept",
        json={"token": token, "full_name": "User", "password": "123"},
    )
    assert r.status_code == 422
