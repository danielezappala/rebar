async def test_list_users_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/users")
    assert r.status_code == 401


async def test_list_users_ok(superuser_client):
    r = await superuser_client.get("/api/v1/users")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data
    assert isinstance(data["items"], list)
    # The superuser inserted by the fixture should be in the list
    assert data["total"] >= 1


async def test_list_users_search(superuser_client):
    r = await superuser_client.get("/api/v1/users?search=test@example.com")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert any("test@example.com" in item["email"] for item in data["items"])
