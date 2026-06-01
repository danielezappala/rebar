# GitHub Copilot Instructions — Scaffolding Gestionale

Full-stack management scaffold: FastAPI + React/Vite + PostgreSQL + Redis + Celery.

## Architecture

### Backend layers (always follow this order)
1. `backend/app/models/` — SQLAlchemy ORM models
2. `backend/app/repositories/` — pure DB queries, only `flush()` never `commit()`
3. `backend/app/services/` — business logic, raises `HTTPException`
4. `backend/app/api/v1/` — endpoints: call service → audit_log → db.commit()

### Every endpoint must
- Use `Depends(require_permission("domain.action"))` for auth
- Have the permission key defined in `backend/app/scripts/seed.py`
- Call `audit_log` for write operations before `db.commit()`

### Celery tasks
Always use task-local NullPool engine, never the global one from `app.db.base`.

## Frontend layers
- `features/<domain>/api.ts` — TanStack Query hooks only
- `features/<domain>/types.ts` — TypeScript interfaces
- `features/<domain>/<Domain>Page.tsx` — UI component

## Rules
- No raw SQL in endpoints
- No `db.commit()` in repositories or services — only in endpoints
- No `t()` at module level — only inside React components
- No hardcoded strings in JSX — always use i18next `t()`
- No new endpoint without a permission in `seed.py`
- No `any` TypeScript without explanation

## When adding a feature
Model → migration (`make migration`) → apply (`make migrate`) → schema → repository → service → router → seed → frontend (api.ts + types.ts + Page.tsx) → route + nav + i18n → tests
