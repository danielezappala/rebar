async def test_health_live(anon_client):
    r = await anon_client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


async def test_health_ready_structure(anon_client):
    r = await anon_client.get("/health/ready")
    assert r.status_code in (200, 503)
    data = r.json()
    assert "status" in data
    assert "checks" in data
    assert "db" in data["checks"]
    assert "redis" in data["checks"]


async def test_health_ready_db_ok(anon_client):
    r = await anon_client.get("/health/ready")
    data = r.json()
    assert data["checks"]["db"] == "ok"
