async def test_list_roles_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/roles")
    assert r.status_code == 401


async def test_list_roles_ok(superuser_client):
    r = await superuser_client.get("/api/v1/roles")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert isinstance(data["items"], list)


async def test_create_role(superuser_client):
    payload = {
        "key": "sprint9_test_role",
        "name": "Sprint 9 Test Role",
        "description": "Created by Sprint 9 test",
        "is_system_role": False,
    }
    r = await superuser_client.post("/api/v1/roles", json=payload)
    assert r.status_code in (200, 201)
    data = r.json()
    assert data["key"] == "sprint9_test_role"
    assert data["name"] == "Sprint 9 Test Role"
    assert "id" in data


async def test_create_role_duplicate_key(superuser_client):
    payload = {"key": "dup_key", "name": "First", "is_system_role": False}
    r1 = await superuser_client.post("/api/v1/roles", json=payload)
    assert r1.status_code in (200, 201)

    r2 = await superuser_client.post("/api/v1/roles", json={"key": "dup_key", "name": "Second", "is_system_role": False})
    assert r2.status_code in (400, 409, 422)
