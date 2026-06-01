# CONCERNS.md — Known Issues, Risks, and Technical Debt

## Security

### Session cookie — secure flag
The `session_id` cookie sets `secure=True` only when `ENVIRONMENT not in ("development", "test")`. This is correct behaviour, but it means that anyone deploying this scaffold without setting `ENVIRONMENT=production` will ship cookies without the `Secure` flag. Verify `ENVIRONMENT` is set correctly in all non-development deployments.

**Location**: `backend/app/api/v1/auth.py` → `_set_session_cookie()`

### OIDC_CLIENT_ID validation bypass
When `ENVIRONMENT=test` or `ENVIRONMENT=ci`, the `Settings` model validator skips the `OIDC_CLIENT_ID` check. This is intentional for CI/testing. Ensure no production system is accidentally started with `ENVIRONMENT=test`.

**Location**: `backend/app/core/config.py` → `_require_oidc_client_id()`

### Email reconciliation on OIDC first login
If a new OIDC identity shares the same email as an existing `User` that has no `AuthAccount`, the system links them without any additional confirmation. This is documented as intentional (admin-triggered scenario), but it could be a risk if emails are not verified by the OIDC provider. The `email_verified` claim from the ID token is normalised but not currently checked before linking.

**Location**: `backend/app/api/v1/auth.py` → `_upsert_oidc_user()`  
**Recommendation**: [ASK USER] Decide whether to gate the reconciliation on `user_info.email_verified == True`.

### Rate limiting
Rate limits are enforced by slowapi using the client's remote IP address. Behind a reverse proxy (Traefik), the real client IP must be forwarded via `X-Forwarded-For`. Without proper proxy trust configuration, rate limiting may apply to the proxy IP rather than the real client.

**Location**: `backend/app/core/limiter.py`  
**Recommendation**: Configure `trusted_hosts` / proxy forwarding in the production Uvicorn/Traefik setup. [ASK USER]

### SESSION_SECRET_KEY default
The default value in `.env.example` is `change-me-in-production`. The `setup.py` script generates a proper secret during `make setup`, but anyone who skips setup and copies `.env.example` directly is at risk.

---

## Architecture and reliability

### Celery beat — no distributed lock
`celery beat` is a single instance. If multiple beat containers are started (e.g., due to a misconfigured deployment), tasks will be enqueued multiple times. The current setup has one `beat` service in all Compose files, which is correct, but this should be monitored in production.

### SSE stream uses NullPool engine per connection
The `/api/v1/jobs/{job_id}/stream` endpoint creates a new `NullPool` engine for each open SSE connection and disposes it when the stream closes. Under heavy concurrent load (many open SSE connections), this could put pressure on PostgreSQL's max_connections. Consider limiting concurrent SSE connections or implementing a shared polling mechanism.

**Location**: `backend/app/api/v1/jobs.py` → `stream_job_status()`

### OIDC discovery and JWKS cache is in-process
The discovery document and JWKS client are cached in module-level dicts (`_discovery_cache`, `_jwks_cache`) with a 1-hour TTL. This cache is per-process and not shared between Uvicorn workers. Under multiple worker processes, each worker will fetch the discovery document independently on first request.

**Location**: `backend/app/auth/oidc.py`

### StorageService singleton
`get_storage()` returns a module-level singleton. The boto3 client is not thread-safe for concurrent calls in some edge cases. For standard usage this is acceptable, but under heavy concurrent upload load, monitor for connection errors.

**Location**: `backend/app/core/storage.py`

---

## Data model

### No soft-delete for most entities
Users are deactivated (`is_active=False`) rather than deleted. Most other entities (roles, jobs, workflow definitions/instances) are hard-deleted. There is no generic soft-delete mechanism. Audit events preserve the actor email as a string (`actor_email`) to survive user deletion, but `actor_id` is set to `NULL` via `ondelete="SET NULL"`.

### WorkflowInstance uniqueness constraint
`UNIQUE(entity_type, entity_id)` on `workflow_instances` means an entity can only have one active workflow at a time. There is no mechanism to "archive" a completed instance and start a new one for the same entity without deleting the old one.

**Location**: `backend/app/models/workflow.py`  
**Recommendation**: [ASK USER] If entities need multiple sequential workflow runs, consider removing the unique constraint and filtering by `completed_at IS NULL` instead.

### Attachment model has no FK to the owning entity
`Attachment` uses a polymorphic pattern (`entity_type` + `entity_id` strings) with no foreign key enforcement. Orphaned attachments can accumulate if the owning entity is deleted without cascading attachment cleanup.

**Recommendation**: [TODO] Add periodic cleanup job or implement cascade delete via application logic in the service layer.

---

## Frontend

### No global error boundary
There is no React Error Boundary component. Unhandled component errors will crash the entire SPA. Consider wrapping `AppLayout` or the router with an error boundary.

**Recommendation**: [TODO] Add a top-level `ErrorBoundary` component.

### QueryClient not configured for global error handling
TanStack Query is used without a global `onError` handler or retry configuration. Query errors are handled per-component via `isError`. Consistent error toasting should be configured at the `QueryClient` level.

**Recommendation**: [TODO] Configure `defaultOptions.queries.onError` in the QueryClient setup.

### Axios instance has no response interceptor for 401
When a session expires, API calls return 401 but the frontend has no global interceptor to redirect to `/login`. Users will see error states without being automatically redirected.

**Location**: `frontend/src/lib/api.ts`  
**Recommendation**: [TODO] Add a response interceptor that redirects to `/login` on 401.

---

## Operations

### No migration rollback documented
The Makefile includes `make migrate` (upgrade) but no `make rollback` command for Alembic downgrade. Teams should document the rollback procedure before production deployments.

### Celery task results not cleaned up
Celery stores task results in Redis (DB 1) indefinitely by default. For long-running deployments, configure `result_expires` in the Celery config to avoid Redis memory growth.

**Location**: `backend/app/core/celery.py`  
**Recommendation**: [TODO] Add `result_expires=3600` (or appropriate TTL) to `celery.conf.update(...)`.

### VERSION file is the single source of truth but requires manual coordination
`make bump version=X.Y.Z` updates `VERSION`, `pyproject.toml`, `config.py`, and `package.json`. This is the correct workflow, but it requires the team to use `make bump` rather than editing files individually.

---

## TODOs found in codebase

No `TODO` / `FIXME` / `HACK` comments were found in the production application code at time of scan. All items above are identified through code review, not inline annotations.
