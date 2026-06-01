# STACK.md — Technology Stack

## Overview

Full-stack management scaffold: FastAPI backend + React/Vite frontend + PostgreSQL + Redis + Celery.
Monorepo layout: `backend/`, `frontend/`, Docker Compose at root.

---

## Backend

| Layer | Technology | Version (pyproject.toml) |
|---|---|---|
| Web framework | FastAPI | >=0.111.0 |
| ASGI server | Uvicorn (standard) | >=0.29.0 |
| ORM | SQLAlchemy (async) | >=2.0.30 |
| DB driver | asyncpg | >=0.29.0 |
| Migrations | Alembic | >=1.13.1 |
| Schema validation | Pydantic v2 + pydantic-settings | >=2.7.1 / >=2.2.1 |
| Task queue | Celery | >=5.4.0 |
| Message broker | Redis (redis-py) | >=5.0.4 |
| Session signing | itsdangerous | >=2.2.0 |
| Rate limiting | slowapi | >=0.1.9 |
| Error tracking | sentry-sdk[fastapi] | >=2.0.0 |
| JWT / OIDC tokens | PyJWT + cryptography | >=2.8.0 / >=42.0.0 |
| HTTP client (OIDC) | httpx | >=0.27.0 |
| File storage | boto3 (S3 / MinIO) | >=1.34.0 |
| File upload parsing | python-multipart | >=0.0.9 |
| Task monitoring | Flower | >=2.0.0 |
| Python version | 3.12+ | — |

### Backend testing

| Tool | Version |
|---|---|
| pytest | >=8.2 |
| pytest-asyncio | >=0.23 |
| pytest-cov | >=5.0 |
| anyio | >=4.4 |
| httpx (ASGI transport) | >=0.27 |

---

## Frontend

| Layer | Technology | Version (package.json) |
|---|---|---|
| UI framework | React | ^19.2.6 |
| Build tool | Vite | ^8.0.12 |
| Language | TypeScript | ~6.0.2 |
| Routing | react-router-dom | ^7.15.1 |
| Data fetching | TanStack React Query | ^5.100.10 |
| HTTP client | axios | ^1.16.1 |
| Styling | Tailwind CSS v4 | ^4.3.0 |
| Component library | shadcn/ui (Base UI primitives) | ^4.8.3 |
| Icons | lucide-react | ^1.17.0 |
| Toast notifications | sonner | ^2.0.7 |
| i18n | i18next + react-i18next | ^26.3.0 / ^17.0.8 |
| Font | Geist Variable (@fontsource-variable) | ^5.2.9 |
| Error tracking | @sentry/react | ^10.55.0 |
| Class utilities | clsx + tailwind-merge + cva | latest |

### Frontend testing

| Tool | Version |
|---|---|
| Vitest | ^3.2.4 |
| @testing-library/react | ^16.3.2 |
| @testing-library/user-event | ^14.6.1 |
| @testing-library/jest-dom | ^6.9.1 |
| jsdom | ^26.1.0 |

---

## Infrastructure

| Service | Image / Technology | Port |
|---|---|---|
| PostgreSQL | postgres:16 | 5432 |
| Redis | redis:7-alpine | 6379 |
| Backend API | Custom Docker image (Python 3.12) | 8000 |
| Frontend dev | Custom Docker image (Node 22) | 5173 |
| Celery worker | Same image as backend | — |
| Celery beat | Same image as backend | — |
| Flower (--profile debug) | Same image as backend | 5555 |
| Mailhog (--profile debug) | mailhog/mailhog | 1025 (SMTP), 8025 (UI) |
| MinIO (--profile storage) | minio/minio | 9000 (API), 9001 (console) |

### Production

Production deployment uses **Traefik** as reverse proxy with automatic TLS via Let's Encrypt.
Compose files: `docker-compose.prod.yml` (production), `docker-compose.staging.yml` (staging).

---

## CI/CD

- **GitHub Actions** (`.github/workflows/ci.yml`)
  - `backend-test`: ruff lint + pytest (coverage ≥ 65%) against postgres:16 + redis:7-alpine services
  - `frontend-test`: eslint + vitest
  - `frontend-build`: `npm run build` smoke check
- **GitHub Actions** (`.github/workflows/release.yml`): release pipeline (details in file)

---

## Key design choices

- **Async-first**: All SQLAlchemy queries use `async`/`await` with asyncpg. No synchronous DB calls in endpoints.
- **Celery workers use NullPool**: Workers run their own `asyncio.run()` loops and must never share the global connection pool. Every Celery task creates a task-local engine with `NullPool` and disposes it after use.
- **Redis serves three roles**: broker (DB 0), result backend (DB 1), session store (DB 2).
- **OIDC-first auth**: Provider-agnostic via discovery document (`/.well-known/openid-configuration`). Email/password login is available as a secondary method. Sessions are signed cookies backed by Redis.
- **S3-compatible storage**: `StorageService` wraps boto3 and works transparently against MinIO (dev) or real AWS S3 (production). Controlled by `STORAGE_ENDPOINT_URL`.
