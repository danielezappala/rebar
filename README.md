# Scaffolding Gestionale

Production-ready full-stack scaffold for building management applications.
Includes auth, RBAC, async jobs, audit log, i18n (IT/EN), email notifications, and system healthcheck out of the box.

## What's included

**Backend** — FastAPI, SQLAlchemy 2 async, PostgreSQL, Alembic, Google OAuth + session-cookie auth, RBAC (roles/permissions), Celery 5 workers, audit log, SMTP email, system info endpoint

**Frontend** — React 19 + TypeScript, Vite, TailwindCSS, react-query, react-i18next (IT/EN), pages: Users, Roles, Jobs, Audit, Notifications, System

**Infrastructure** — PostgreSQL 16, Redis 7, Celery workers + beat, Flower (debug), Mailhog (debug), Docker Compose, GitHub Actions CI

## Prerequisites

- Docker Desktop ≥ 24 (or Docker Engine + Compose plugin ≥ 2.20)
- A Google Cloud project with an OAuth 2.0 Client ID (for login to work)
- Node.js ≥ 22 — only if running frontend outside Docker
- Python ≥ 3.12 — only if running backend outside Docker

## Quick start

```bash
# 1. Create a new project from the scaffold (no git history included)
npx degit github:<your-org>/scaffolding-gestionale my-project
cd my-project
git init && git add -A && git commit -m "initial scaffold"

# 2. Run the guided setup wizard
make setup
```

`make setup` è uno script interattivo che chiede Google Client ID, email del superuser e configurazione SMTP, genera automaticamente la `SESSION_SECRET_KEY`, crea il file `.env` e offre di avviare l'intera stack in un solo colpo (`make up-build && make migrate && make seed`).

> [`degit`](https://github.com/Rich-Harris/degit) scarica il contenuto del repo senza la storia git,
> così il nuovo progetto parte pulito. Richiede solo Node installato (nessuna installazione globale).

In alternativa, configura manualmente:

```bash
cp .env.example .env
# modifica .env: imposta almeno GOOGLE_CLIENT_ID e SESSION_SECRET_KEY
make up-build && make migrate && make seed
```

To also start Flower (Celery monitor) and Mailhog (SMTP catcher):
```bash
docker compose --profile debug up -d
# Flower:   http://localhost:5555  (admin:admin)
# Mailhog:  http://localhost:8025
```

## Development workflow

| Command | Description |
|---|---|
| `make up` | Start all services (with port check) |
| `make up-build` | Rebuild images and start |
| `make down` | Stop all services |
| `make logs` | Tail all service logs |
| `make shell` | Bash shell inside the backend container |
| `make migrate` | Apply pending Alembic migrations |
| `make migration` | Create a new migration (prompts for message) |
| `make seed` | Seed permissions, roles, and superuser |
| `make test` | Run backend pytest + frontend vitest |
| `make lint` | Run ruff (backend) + eslint (frontend) |
| `make ports` | Show/re-assign port assignments |

Both backend (`--reload`) and frontend (Vite HMR) support hot reload via volume mounts — no rebuild needed for code changes.

### Running outside Docker

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[test]"
# Export required env vars (see .env.example) then:
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```

## Running tests

```bash
# All (via Docker Compose)
make test

# Backend only — verbose
docker compose exec backend pytest -v

# Backend locally (needs app_test database)
cd backend
SQLALCHEMY_DATABASE_URI=postgresql+asyncpg://app:app@localhost/app_test pytest -v

# Frontend only
docker compose exec frontend npm test
# or locally:
cd frontend && npm test
```

The backend test suite (15 tests) uses a per-test PostgreSQL schema lifecycle — tables are created and dropped for each test so there is no shared state. The frontend suite (4 tests) uses Vitest + React Testing Library with mocked API calls.

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_USER` | `app` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `app` | PostgreSQL password |
| `POSTGRES_DB` | `app` | PostgreSQL database name |
| `POSTGRES_SERVER` | `postgres` | PostgreSQL host (service name in Compose) |
| `REDIS_HOST` | `redis` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `GOOGLE_CLIENT_ID` | — | Google OAuth Client ID |
| `SESSION_SECRET_KEY` | `change-me-in-production` | Signs session cookies — use a random 32-byte hex string in production |
| `APP_VERSION` | `0.1.0` | Application version (reported by `/` and `/api/v1/system/info`) |
| `ENVIRONMENT` | `development` | `development` \| `staging` \| `production` |
| `BACKEND_CORS_ORIGINS` | `["http://localhost:5173"]` | Allowed CORS origins |
| `BACKEND_PORT` | `8000` | Host port for the backend container |
| `FRONTEND_PORT` | `5173` | Host port for the frontend container |
| `INITIAL_SUPERUSER_EMAIL` | — | Email of the first superuser created by `make seed` |
| `EMAILS_ENABLED` | `False` | Set `True` to actually send emails |
| `SMTP_HOST` | `localhost` | SMTP server host |
| `SMTP_PORT` | `1025` | SMTP server port |
| `SMTP_FROM` | `noreply@scaffolding.local` | Sender address |
| `SMTP_TLS` | `False` | Use SMTP_SSL (port 465) |
| `SMTP_USER` / `SMTP_PASSWORD` | — | SMTP auth credentials |
| `FLOWER_BASIC_AUTH` | `admin:admin` | Basic auth for Flower dashboard |

See [`.env.example`](.env.example) for the full template with comments.

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        Browser                               │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTP
┌───────────────────────────▼──────────────────────────────────┐
│  Frontend  (React + Vite)         :5173                      │
│  Proxies /api/* → backend:8000                               │
└───────────────────────────┬──────────────────────────────────┘
                            │
┌───────────────────────────▼──────────────────────────────────┐
│  Backend  (FastAPI + uvicorn)      :8000                     │
│  /api/v1/*  — REST API                                       │
│  /health    — liveness + readiness probes                    │
└──────────┬──────────────────────────┬────────────────────────┘
           │ asyncpg                  │ redis-py
┌──────────▼──────────┐   ┌──────────▼──────────────────────── ┐
│  PostgreSQL 16       │   │  Redis 7                           │
│  (data + migrations) │   │  (sessions + Celery broker/backend)│
└─────────────────────┘   └──────────┬─────────────────────────┘
                                     │
                          ┌──────────▼──────────────────────────┐
                          │  Celery Worker                       │
                          │  queues: default, emails, exports,   │
                          │          imports, maintenance        │
                          └─────────────────────────────────────┘
```

| Service | Port | Notes |
|---|---|---|
| Frontend (Vite) | 5173 | Proxies `/api` and `/health` to backend |
| Backend (FastAPI) | 8000 | API at `/api/v1`, health at `/health` |
| PostgreSQL | 5432 | Not exposed by default |
| Redis | 6379 | Not exposed by default |
| Flower | 5555 | `--profile debug` only |
| Mailhog SMTP | 1025 / 8025 | `--profile debug` only |

## Extending the scaffold

To add a new feature module (example: `invoices`):

1. **Model** — `backend/app/models/invoice.py`; import in `backend/app/models/__init__.py`
2. **Migration** — `make migration` → `make migrate`
3. **Schemas** — `backend/app/schemas/invoice.py`
4. **Repository** — `backend/app/repositories/invoice.py`
5. **Service** — `backend/app/services/invoice.py`
6. **Router** — `backend/app/api/v1/invoices.py`; protect endpoints with `require_permission("invoices.read")` etc.
7. **Register router** — add to `backend/app/api/v1/router.py`
8. **Permissions** — add to `PERMISSIONS` in `backend/app/scripts/seed.py`; run `make seed`
9. **Frontend feature** — `frontend/src/features/invoices/` (api.ts, types.ts, InvoicesPage.tsx)
10. **Wire route** — `frontend/src/App.tsx` + nav item in `Sidebar.tsx` + i18n keys in both locale files
11. **Tests** — `backend/tests/test_invoices.py` using `superuser_client` and `anon_client` fixtures

See [`CLAUDE.md`](CLAUDE.md) for architecture patterns, conventions, and the "what NOT to do" list.
