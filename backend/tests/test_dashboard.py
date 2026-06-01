"""Tests for the dashboard endpoint."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_dashboard_requires_auth(anon_client: AsyncClient):
    r = await anon_client.get("/api/v1/dashboard/")
    assert r.status_code == 401


@pytest.mark.asyncio
async def test_dashboard_returns_stats(superuser_client: AsyncClient):
    r = await superuser_client.get("/api/v1/dashboard/")
    assert r.status_code == 200
    data = r.json()
    assert "users_total" in data
    assert "users_active" in data
    assert "roles_total" in data
    assert "jobs" in data
    assert "audit_events_24h" in data
    assert "recent_audit" in data
    assert isinstance(data["jobs"]["pending"], int)
    assert isinstance(data["recent_audit"], list)


@pytest.mark.asyncio
async def test_dashboard_users_count(superuser_client: AsyncClient):
    """Superuser fixture creates 1 user — users_total should be >= 1."""
    r = await superuser_client.get("/api/v1/dashboard/")
    assert r.status_code == 200
    assert r.json()["users_total"] >= 1
    assert r.json()["users_active"] >= 1
