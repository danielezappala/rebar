# ARCHITECTURE.md — Architectural Patterns

## Request lifecycle

```
HTTP Request
    │
    ▼
CORSMiddleware
    │
    ▼
RequestLoggingMiddleware          ← attaches request_id (UUID), logs method/path/status/ms
    │                               propagates user_id from session cookie (best-effort)
    ▼
RateLimitExceeded handler (slowapi)  ← 200/min global; auth endpoints have tighter limits
    │
    ▼
FastAPI router / dependency injection
    │
    ├── Depends(get_db)           ← yields AsyncSession from SessionLocal pool
    │
    ├── Depends(get_current_user) ← validates signed cookie → Redis session lookup → User ORM
    │   OR
    │   Depends(require_permission("domain.action"))
    │       └── wraps get_current_user; superusers bypass; others need permission in a role
    │
    ▼
Endpoint function
    │
    ├── Service(db).method(...)   ← business logic, raises HTTPException on failure
    │       └── Repository(db).method(...)  ← pure SQLAlchemy, always flush() never commit()
    │
    ├── audit_log(db, actor, ...) ← non-raising; flushes AuditEvent to session (no commit)
    │
    └── await db.commit()         ← single commit point per write endpoint
```

---

## Repository layer

- Location: `backend/app/repositories/`
- **Pure data access** — no business rules, no HTTPException.
- Only calls `await db.flush()` — **never** `await db.commit()`.
- Returns ORM model instances. Pydantic serialization happens in the endpoint.
- Uses `selectinload` for eager-loading relationships when needed (e.g., `User.roles` + `Role.permissions`).

```python
# Correct: flush only
async def update(self, user: User, **kwargs) -> User:
    for key, value in kwargs.items():
        setattr(user, key, value)
    await self.db.flush()
    return await self.get_by_id(user.id)
```

---

## Service layer

- Location: `backend/app/services/`
- Receives an `AsyncSession` in `__init__`.
- Instantiates its own Repository objects.
- Owns **business rules** and raises `HTTPException` when invariants are violated.
- Does **not** call `db.commit()` — that is always the endpoint's responsibility.

```python
# Correct: service raises, does not commit
async def assign_role(self, user_id: int, role_key: str) -> User:
    role = await self.role_repo.get_by_key(role_key)
    if not role:
        raise HTTPException(status_code=404, detail=f"Ruolo '{role_key}' non trovato")
    await self.user_repo.assign_role(user_id, role.id)
    return await self.user_repo.get_by_id(user_id)
```

---

## Endpoint layer

The endpoint is the only layer that:
1. Commits the database transaction.
2. Calls `audit_log()` (before `db.commit()`).
3. Returns Pydantic response models.

```python
@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("users.write")),
):
    service = UserService(db)
    user = await service.update_user(user_id, data)
    await audit_log(
        db, current_user, "users.update", "user",
        entity_id=user.id, entity_label=user.email,
    )
    await db.commit()           # ← single commit
    return UserResponse.model_validate(user)
```

---

## Authentication

### OIDC flow (primary)

```
Browser                     Backend                     OIDC Provider
   │                           │                              │
   │  GET /auth/oidc/login      │                              │
   │ ──────────────────────────>│                              │
   │                           │  fetch /.well-known/openid-  │
   │                           │  configuration               │
   │                           │ ─────────────────────────────>│
   │  { auth_url }             │                              │
   │ <──────────────────────────│  store state+verifier in     │
   │                           │  Redis (5-min TTL)           │
   │  redirect to auth_url     │                              │
   │ ──────────────────────────────────────────────────────────>
   │                           │                              │
   │  GET /auth/oidc/callback?code=…&state=…                  │
   │ ──────────────────────────>│                              │
   │                           │  exchange code (PKCE)        │
   │                           │ ─────────────────────────────>│
   │                           │  validate ID token (JWKS)    │
   │                           │  upsert User + AuthAccount   │
   │                           │  set session cookie          │
   │  redirect to FRONTEND_URL │                              │
   │ <──────────────────────────│                              │
```

Key points:
- PKCE (S256) is always used — state + verifier stored in Redis for 5 minutes.
- The provider is identified by the stable issuer URL, not a string like `"google"`.
- First login creates `User` + `AuthAccount`. Subsequent logins from the same provider find the `AuthAccount` by `(provider, provider_subject)`.
- Email reconciliation: if a new OIDC identity has the same email as an existing `User` without an `AuthAccount`, they are linked. This is intentional and admin-controlled.

### Email/password login (secondary)

`POST /api/v1/auth/login/email` — rate-limited to 10/minute. Requires `hashed_password` to be set on the user (not set for OIDC-only accounts).

### Session management

- Sessions stored in Redis DB 2 with a 7-day TTL (sliding window — TTL refreshed on each access).
- The cookie value is a signed token (itsdangerous `URLSafeSerializer`) wrapping the Redis key.
- `secure=True` is set on all environments except `development` and `test`.

---

## Authorization

`require_permission` is a FastAPI dependency factory:

```python
def require_permission(permission_key: str):
    async def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.is_superuser:
            return current_user                          # superuser bypasses all checks
        user_permissions = {p.key for role in current_user.roles for p in role.permissions}
        if permission_key not in user_permissions:
            raise HTTPException(status_code=403, detail=f"Permesso '{permission_key}' richiesto")
        return current_user
    return dependency
```

Permission keys follow the format `domain.action` (e.g., `users.read`, `jobs.trigger`). The full list is maintained in `backend/app/scripts/seed.py`.

### Frontend permission gating

`usePermission(key: string): boolean` — reads from `AuthContext.user.permissions[]`. Superusers always return `true`. Used to conditionally render buttons and nav items.

---

## Audit logging

`audit_log()` in `backend/app/audit/logger.py`:

- **Non-raising**: wraps everything in try/except; failures are logged but do not abort the request.
- **No commit**: only calls `db.flush()` — the endpoint commits everything atomically.
- Signature: `audit_log(db, actor, action, entity_type, entity_id=None, entity_label=None, changes=None)`
- The `changes` dict typically carries `{"before": {...}, "after": {...}}` for update operations.

Audit events are stored in the `audit_events` table, indexed on `actor_id`, `action`, `entity_type`, and `created_at`.

---

## Celery tasks and NullPool

Celery workers run in a separate process. They call `asyncio.run()` to execute async SQLAlchemy code, which creates a **new event loop** per task. This is incompatible with the shared connection pool in `app.db.base`.

**Rule**: Every Celery task (and the `@job_lifecycle` decorator) must create a task-local engine with `NullPool` and dispose it after use.

```python
# Correct pattern (from exports.py and decorators.py)
engine = create_async_engine(settings.database_url, poolclass=NullPool)
session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
async with session_factory() as db:
    # ... do work ...
await engine.dispose()
```

Never import or use `app.db.base.engine` or `app.db.base.SessionLocal` inside a Celery task.

### Task queues

| Queue | Tasks routed to it |
|---|---|
| `default` | Workflow side effects, general tasks |
| `exports` | `exports.*` (e.g., `exports.export_users_csv`) |
| `emails` | `emails.*` (send_email, send_welcome_email, …) |
| `maintenance` | Maintenance/cleanup tasks |

### @job_lifecycle decorator

`backend/app/tasks/decorators.py` — wraps a `bind=True` Celery task to automatically:
1. Update `Job.status` to `running` + set `started_at` + `celery_task_id` at task start.
2. Update `Job.status` to `success` + set `completed_at` + `result` on success.
3. Update `Job.status` to `failed` + set `completed_at` + `error` on exception.

The caller (API endpoint) must create the `Job` record with `status=pending` before calling `.delay()`.

---

## Workflow engine

`WorkflowService` in `backend/app/services/workflow.py` implements a **data-driven state machine**:

- `WorkflowDefinition` defines states (JSONB list of `{name, label, is_terminal, color}`) and `initial_state`.
- `WorkflowTransition` defines allowed edges: `from_state → to_state`, optional `required_permission`, optional `side_effects`.
- `WorkflowInstance` tracks one entity's current state. One entity (identified by `entity_type + entity_id`) can have at most one active instance (`UNIQUE(entity_type, entity_id)`).
- `WorkflowTransitionHistory` is an append-only log of all transitions with actor and optional comment.

**Transition side effects**: When a transition has `side_effects.on_enter`, the service calls `celery.send_task()` with the configured task, queue, and params. The special param value `"__actor_email__"` is replaced with the actor's email at dispatch time.

---

## SSE (Server-Sent Events) for job streaming

`GET /api/v1/jobs/{job_id}/stream` — uses `StreamingResponse` with an async generator that polls the job status every 2 seconds using a **NullPool engine** (to avoid event-loop sharing) and closes the stream when the status reaches a terminal state (`success`, `failed`, `cancelled`).

Frontend consumes this with the `useJobStream` hook in `frontend/src/hooks/useJobStream.ts`.

---

## File storage

`StorageService` (singleton via `get_storage()`) wraps boto3:
- `upload(data, filename, content_type) -> str` — uploads and returns the object key.
- `presign(key, expires=3600) -> str` — returns a pre-signed download URL.
- `delete(key)` — deletes the object.
- `Attachment` model links uploaded files to any entity via `(entity_type, entity_id)`.

In development, MinIO is available via `--profile storage`. In production, set `STORAGE_ENDPOINT_URL=None` and real AWS credentials.

---

## Structured logging

`backend/app/core/logging.py`:
- All log records are emitted as single-line JSON with fields: `ts`, `level`, `logger`, `request_id`, `message`, optionally `user_id` and `exc`.
- `RequestLoggingMiddleware` attaches a `request_id` (from `X-Request-ID` header or generated UUID) and propagates it via `ContextVar` so all log lines within a request share the same ID.
- Noisy loggers (`uvicorn.access`, `sqlalchemy.engine`) are silenced to WARNING.
- Health and root endpoints (`/health`, `/`) are excluded from access logs.
