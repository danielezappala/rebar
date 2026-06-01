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


async def test_list_users_pagination(superuser_client):
    r = await superuser_client.get("/api/v1/users?skip=0&limit=5")
    assert r.status_code == 200
    data = r.json()
    assert data["limit"] == 5
    assert data["skip"] == 0


async def test_get_me(superuser_client):
    r = await superuser_client.get("/api/v1/users/me")
    assert r.status_code == 200
    assert r.json()["email"] == "test@example.com"


async def test_update_me(superuser_client):
    r = await superuser_client.patch("/api/v1/users/me", json={"full_name": "Updated Name"})
    assert r.status_code == 200
    assert r.json()["full_name"] == "Updated Name"


async def test_get_user_ok(superuser_client, db_session):
    from app.models.user import User
    user = User(email="target@example.com", full_name="Target", is_active=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    r = await superuser_client.get(f"/api/v1/users/{user.id}")
    assert r.status_code == 200
    assert r.json()["email"] == "target@example.com"


async def test_get_user_not_found(superuser_client):
    r = await superuser_client.get("/api/v1/users/99999")
    assert r.status_code == 404


async def test_update_user(superuser_client, db_session):
    from app.models.user import User
    user = User(email="edit@example.com", full_name="Before", is_active=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    r = await superuser_client.put(f"/api/v1/users/{user.id}", json={"full_name": "After"})
    assert r.status_code == 200
    assert r.json()["full_name"] == "After"


async def test_deactivate_user(superuser_client, db_session):
    from app.models.user import User
    user = User(email="todeactivate@example.com", full_name="Active", is_active=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    r = await superuser_client.delete(f"/api/v1/users/{user.id}")
    assert r.status_code == 200
    assert r.json()["is_active"] is False


async def test_change_password_too_short(superuser_client):
    r = await superuser_client.post("/api/v1/users/me/change-password", json={
        "current_password": "anything",
        "new_password": "short",
    })
    assert r.status_code == 422


async def test_assign_role_not_found(superuser_client, db_session):
    from app.models.user import User
    user = User(email="roletest@example.com", full_name="Role Test", is_active=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    r = await superuser_client.post(f"/api/v1/users/{user.id}/roles", json={"role_key": "nonexistent_role"})
    assert r.status_code == 404


async def test_revoke_role_not_existing(superuser_client, db_session):
    from app.models.user import User
    user = User(email="revoketest@example.com", full_name="Revoke Test", is_active=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    r = await superuser_client.delete(f"/api/v1/users/{user.id}/roles/nonexistent")
    assert r.status_code in (400, 404)
