from app.models.audit import AuditEvent


async def test_list_audit_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/audit")
    assert r.status_code == 401


async def test_list_audit_empty(superuser_client):
    r = await superuser_client.get("/api/v1/audit")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data
    assert isinstance(data["items"], list)


async def test_list_audit_with_event(superuser_client, db_session):
    event = AuditEvent(
        actor_email="test@example.com",
        action="test.action",
        entity_type="test_entity",
        entity_id=42,
        entity_label="Test Entity",
    )
    db_session.add(event)
    await db_session.commit()

    r = await superuser_client.get("/api/v1/audit")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    actions = [item["action"] for item in data["items"]]
    assert "test.action" in actions
