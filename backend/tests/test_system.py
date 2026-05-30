async def test_system_info_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/system/info")
    assert r.status_code == 401


async def test_system_info_ok(superuser_client):
    r = await superuser_client.get("/api/v1/system/info")
    assert r.status_code == 200
    data = r.json()
    for field in ("app_name", "app_version", "python_version", "environment",
                  "db_status", "redis_status", "workers", "workers_count",
                  "uptime_seconds", "uptime_human"):
        assert field in data, f"Missing field: {field}"
    assert isinstance(data["workers"], list)
    assert isinstance(data["workers_count"], int)
    assert data["db_status"] == "ok"
