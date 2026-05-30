"""
Test del modulo Workflow.
Ogni test parte da DB vuoto (fixture db_session crea/distrugge lo schema).
Le definizioni workflow sono create al volo — nessuna dipendenza da dati esterni.
"""

import pytest

# ── Payload di definizione riutilizzabile ─────────────────────────────────────

STATES = [
    {"name": "draft",    "label": "Bozza",       "is_terminal": False, "color": "gray"},
    {"name": "review",   "label": "In revisione", "is_terminal": False, "color": "blue"},
    {"name": "approved", "label": "Approvato",    "is_terminal": True,  "color": "green"},
    {"name": "rejected", "label": "Rifiutato",    "is_terminal": True,  "color": "red"},
]

DEF_PAYLOAD = {
    "key": "test_approval",
    "name": "Test Approval",
    "description": "Workflow di test",
    "states": STATES,
    "initial_state": "draft",
}

TRANSITION_DRAFT_REVIEW = {
    "from_state": "draft",
    "to_state": "review",
    "name": "Invia in revisione",
    "sort_order": 0,
}

TRANSITION_REVIEW_APPROVED = {
    "from_state": "review",
    "to_state": "approved",
    "name": "Approva",
    "sort_order": 0,
}

TRANSITION_REVIEW_REJECTED = {
    "from_state": "review",
    "to_state": "rejected",
    "name": "Rifiuta",
    "sort_order": 1,
}


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _create_def(client, payload=None) -> dict:
    r = await client.post("/api/v1/workflows/definitions", json=payload or DEF_PAYLOAD)
    assert r.status_code == 201, r.text
    return r.json()


async def _add_transition(client, def_id: int, tr: dict) -> dict:
    r = await client.post(f"/api/v1/workflows/definitions/{def_id}/transitions", json=tr)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_instance(client, def_id: int, entity_type="doc", entity_id=1) -> dict:
    r = await client.post("/api/v1/workflows/instances", json={
        "workflow_def_id": def_id,
        "entity_type": entity_type,
        "entity_id": entity_id,
    })
    assert r.status_code == 201, r.text
    return r.json()


# ── Definitions ───────────────────────────────────────────────────────────────

async def test_list_definitions_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/workflows/definitions")
    assert r.status_code == 401


async def test_create_definition(superuser_client):
    r = await superuser_client.post("/api/v1/workflows/definitions", json=DEF_PAYLOAD)
    assert r.status_code == 201
    data = r.json()
    assert data["key"] == "test_approval"
    assert data["initial_state"] == "draft"
    assert len(data["states"]) == 4
    assert data["is_active"] is True
    assert data["transitions"] == []


async def test_create_definition_duplicate_key(superuser_client):
    await _create_def(superuser_client)
    r = await superuser_client.post("/api/v1/workflows/definitions", json=DEF_PAYLOAD)
    assert r.status_code == 409


async def test_create_definition_invalid_initial_state(superuser_client):
    payload = {**DEF_PAYLOAD, "key": "wf_bad", "initial_state": "nonexistent"}
    r = await superuser_client.post("/api/v1/workflows/definitions", json=payload)
    assert r.status_code == 422


async def test_get_definition(superuser_client):
    created = await _create_def(superuser_client)
    r = await superuser_client.get(f"/api/v1/workflows/definitions/{created['id']}")
    assert r.status_code == 200
    assert r.json()["key"] == "test_approval"


async def test_list_definitions(superuser_client):
    await _create_def(superuser_client)
    r = await superuser_client.get("/api/v1/workflows/definitions")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert isinstance(data["items"], list)


async def test_update_definition(superuser_client):
    created = await _create_def(superuser_client)
    r = await superuser_client.put(
        f"/api/v1/workflows/definitions/{created['id']}",
        json={"name": "Updated Name", "is_active": False},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["name"] == "Updated Name"
    assert data["is_active"] is False


async def test_delete_definition(superuser_client):
    created = await _create_def(superuser_client)
    r = await superuser_client.delete(f"/api/v1/workflows/definitions/{created['id']}")
    assert r.status_code == 204
    r2 = await superuser_client.get(f"/api/v1/workflows/definitions/{created['id']}")
    assert r2.status_code == 404


# ── Transitions ───────────────────────────────────────────────────────────────

async def test_add_transition(superuser_client):
    definition = await _create_def(superuser_client)
    tr = await _add_transition(superuser_client, definition["id"], TRANSITION_DRAFT_REVIEW)
    assert tr["from_state"] == "draft"
    assert tr["to_state"] == "review"
    assert tr["name"] == "Invia in revisione"
    assert tr["required_permission"] is None


async def test_add_transition_invalid_state(superuser_client):
    definition = await _create_def(superuser_client)
    r = await superuser_client.post(
        f"/api/v1/workflows/definitions/{definition['id']}/transitions",
        json={"from_state": "nonexistent", "to_state": "review", "name": "Bad"},
    )
    assert r.status_code == 422


async def test_add_transition_with_permission(superuser_client):
    definition = await _create_def(superuser_client)
    payload = {**TRANSITION_REVIEW_APPROVED, "required_permission": "invoices.approve"}
    tr = await _add_transition(superuser_client, definition["id"], payload)
    assert tr["required_permission"] == "invoices.approve"


async def test_delete_transition(superuser_client):
    definition = await _create_def(superuser_client)
    tr = await _add_transition(superuser_client, definition["id"], TRANSITION_DRAFT_REVIEW)
    r = await superuser_client.delete(
        f"/api/v1/workflows/definitions/{definition['id']}/transitions/{tr['id']}"
    )
    assert r.status_code == 204


# ── Instances ─────────────────────────────────────────────────────────────────

async def test_create_instance_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/workflows/instances")
    assert r.status_code == 401


async def test_create_instance(superuser_client):
    definition = await _create_def(superuser_client)
    instance = await _create_instance(superuser_client, definition["id"])
    assert instance["current_state"] == "draft"   # initial_state della definizione
    assert instance["entity_type"] == "doc"
    assert instance["entity_id"] == 1
    assert instance["completed_at"] is None
    assert "definition" in instance


async def test_create_instance_definition_not_found(superuser_client):
    r = await superuser_client.post("/api/v1/workflows/instances", json={
        "workflow_def_id": 99999, "entity_type": "doc", "entity_id": 1,
    })
    assert r.status_code == 404


async def test_create_instance_duplicate_entity(superuser_client):
    definition = await _create_def(superuser_client)
    await _create_instance(superuser_client, definition["id"], entity_id=1)
    r = await superuser_client.post("/api/v1/workflows/instances", json={
        "workflow_def_id": definition["id"], "entity_type": "doc", "entity_id": 1,
    })
    assert r.status_code == 409


async def test_get_instance_for_entity(superuser_client):
    definition = await _create_def(superuser_client)
    await _create_instance(superuser_client, definition["id"], entity_type="invoice", entity_id=42)
    r = await superuser_client.get("/api/v1/workflows/instances/entity", params={
        "entity_type": "invoice", "entity_id": 42,
    })
    assert r.status_code == 200
    assert r.json()["entity_id"] == 42


async def test_get_instance_for_entity_not_found(superuser_client):
    r = await superuser_client.get("/api/v1/workflows/instances/entity", params={
        "entity_type": "ghost", "entity_id": 99,
    })
    assert r.status_code == 404


async def test_list_instances_filters(superuser_client):
    definition = await _create_def(superuser_client)
    await _create_instance(superuser_client, definition["id"], entity_type="invoice", entity_id=1)
    await _create_instance(superuser_client, definition["id"], entity_type="invoice", entity_id=2)
    await _create_instance(superuser_client, definition["id"], entity_type="report", entity_id=1)

    r = await superuser_client.get("/api/v1/workflows/instances", params={"entity_type": "invoice"})
    assert r.status_code == 200
    assert r.json()["total"] == 2

    r2 = await superuser_client.get("/api/v1/workflows/instances", params={"current_state": "draft"})
    assert r2.status_code == 200
    assert r2.json()["total"] == 3


# ── Transitions (state changes) ───────────────────────────────────────────────

async def _setup_instance_with_transitions(client):
    """Crea definizione + transizioni + istanza, restituisce (instance, def)."""
    definition = await _create_def(client)
    def_id = definition["id"]
    tr1 = await _add_transition(client, def_id, TRANSITION_DRAFT_REVIEW)
    tr2 = await _add_transition(client, def_id, TRANSITION_REVIEW_APPROVED)
    tr3 = await _add_transition(client, def_id, TRANSITION_REVIEW_REJECTED)
    instance = await _create_instance(client, def_id)
    return instance, tr1, tr2, tr3


async def test_transition_ok(superuser_client):
    instance, tr1, *_ = await _setup_instance_with_transitions(superuser_client)
    assert instance["current_state"] == "draft"

    r = await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr1["id"], "comment": "Pronto per la revisione"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["current_state"] == "review"
    assert data["completed_at"] is None   # review non è terminale


async def test_transition_invalid_state(superuser_client):
    """Non si può usare una transizione di review→approved se si è in draft."""
    instance, _, tr2, _ = await _setup_instance_with_transitions(superuser_client)
    r = await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr2["id"]},
    )
    assert r.status_code == 409


async def test_transition_to_terminal_state(superuser_client):
    """Raggiungendo uno stato terminale, completed_at viene impostato."""
    instance, tr1, tr2, _ = await _setup_instance_with_transitions(superuser_client)

    # draft → review
    await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr1["id"]},
    )
    # review → approved (terminale)
    r = await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr2["id"], "comment": "LGTM"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["current_state"] == "approved"
    assert data["completed_at"] is not None


async def test_transition_rejected_path(superuser_client):
    instance, tr1, _, tr3 = await _setup_instance_with_transitions(superuser_client)

    await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr1["id"]},
    )
    r = await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr3["id"], "comment": "Non va bene"},
    )
    assert r.status_code == 200
    assert r.json()["current_state"] == "rejected"
    assert r.json()["completed_at"] is not None


# ── History ───────────────────────────────────────────────────────────────────

async def test_history_records_transitions(superuser_client):
    instance, tr1, tr2, _ = await _setup_instance_with_transitions(superuser_client)

    await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr1["id"], "comment": "Invio"},
    )
    await superuser_client.post(
        f"/api/v1/workflows/instances/{instance['id']}/transition",
        json={"transition_id": tr2["id"], "comment": "Ok"},
    )

    r = await superuser_client.get(f"/api/v1/workflows/instances/{instance['id']}/history")
    assert r.status_code == 200
    history = r.json()
    assert len(history) == 2
    assert history[0]["from_state"] == "draft"
    assert history[0]["to_state"] == "review"
    assert history[0]["comment"] == "Invio"
    assert history[1]["from_state"] == "review"
    assert history[1]["to_state"] == "approved"
    assert history[1]["actor_email"] == "test@example.com"


async def test_history_empty_on_new_instance(superuser_client):
    definition = await _create_def(superuser_client)
    instance = await _create_instance(superuser_client, definition["id"])
    r = await superuser_client.get(f"/api/v1/workflows/instances/{instance['id']}/history")
    assert r.status_code == 200
    assert r.json() == []
