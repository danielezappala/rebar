"""Tests for profile update and change-password."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_update_profile_name(superuser_client: AsyncClient):
    r = await superuser_client.patch(
        "/api/v1/users/me",
        json={"full_name": "Updated Name"},
    )
    assert r.status_code == 200
    assert r.json()["full_name"] == "Updated Name"


@pytest.mark.asyncio
async def test_update_profile_avatar(superuser_client: AsyncClient):
    r = await superuser_client.patch(
        "/api/v1/users/me",
        json={"avatar_url": "https://example.com/avatar.png"},
    )
    assert r.status_code == 200
    assert r.json()["avatar_url"] == "https://example.com/avatar.png"


@pytest.mark.asyncio
async def test_change_password_no_existing(superuser_client: AsyncClient):
    """User has no password yet — can set one without current_password."""
    r = await superuser_client.post(
        "/api/v1/users/me/change-password",
        json={"current_password": "", "new_password": "newpassword123"},
    )
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_change_password_too_short(superuser_client: AsyncClient):
    r = await superuser_client.post(
        "/api/v1/users/me/change-password",
        json={"current_password": "", "new_password": "short"},
    )
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_change_password_wrong_current(superuser_client: AsyncClient, db_session):
    """Set a password first, then try wrong current password."""
    from app.auth.password import hash_password
    from sqlalchemy import select
    from app.models.user import User

    res = await db_session.execute(select(User).where(User.email == "test@example.com"))
    user = res.scalar_one()
    user.hashed_password = hash_password("correctpassword")
    await db_session.commit()

    r = await superuser_client.post(
        "/api/v1/users/me/change-password",
        json={"current_password": "wrongpassword", "new_password": "newpassword123"},
    )
    assert r.status_code == 400
