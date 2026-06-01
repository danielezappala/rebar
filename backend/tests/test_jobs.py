from unittest.mock import patch, MagicMock


async def test_list_jobs_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/jobs")
    assert r.status_code == 401


async def test_list_jobs_ok(superuser_client):
    r = await superuser_client.get("/api/v1/jobs")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data
    assert isinstance(data["items"], list)


async def test_list_jobs_filter_by_status(superuser_client):
    r = await superuser_client.get("/api/v1/jobs?status=pending")
    assert r.status_code == 200


async def test_list_jobs_filter_by_task_name(superuser_client):
    r = await superuser_client.get("/api/v1/jobs?task_name=exports.export_users_csv")
    assert r.status_code == 200


async def test_list_jobs_pagination(superuser_client):
    r = await superuser_client.get("/api/v1/jobs?skip=0&limit=5")
    assert r.status_code == 200
    data = r.json()
    assert data["limit"] == 5
    assert data["skip"] == 0


async def test_get_job_not_found(superuser_client):
    r = await superuser_client.get("/api/v1/jobs/99999")
    assert r.status_code == 404


async def test_get_job_requires_auth(anon_client):
    r = await anon_client.get("/api/v1/jobs/1")
    assert r.status_code == 401


async def test_trigger_export_users(superuser_client):
    mock_task = MagicMock()
    mock_task.id = "fake-celery-id"
    with patch("app.tasks.exports.export_users_csv.apply_async", return_value=mock_task):
        r = await superuser_client.post("/api/v1/jobs/export-users")
    assert r.status_code == 200
    data = r.json()
    assert "job_id" in data


async def test_trigger_export_users_requires_auth(anon_client):
    r = await anon_client.post("/api/v1/jobs/export-users")
    assert r.status_code == 401


async def test_cancel_job_not_found(superuser_client):
    r = await superuser_client.delete("/api/v1/jobs/99999/cancel")
    assert r.status_code == 404


async def test_cancel_job_requires_auth(anon_client):
    r = await anon_client.delete("/api/v1/jobs/1/cancel")
    assert r.status_code == 401


async def test_get_job_after_trigger(superuser_client):
    mock_task = MagicMock()
    mock_task.id = "fake-celery-id-2"
    with patch("app.tasks.exports.export_users_csv.apply_async", return_value=mock_task):
        r = await superuser_client.post("/api/v1/jobs/export-users")
    assert r.status_code == 200
    job_id = r.json()["job_id"]

    r2 = await superuser_client.get(f"/api/v1/jobs/{job_id}")
    assert r2.status_code == 200
    data = r2.json()
    assert data["id"] == job_id
    assert data["task_name"] == "exports.export_users_csv"
    assert data["status"] in ("pending", "running", "success", "failed", "cancelled")
