# STRUCTURE.md — Codebase Layout

## Monorepo root

```
New_scaffolding/
├── backend/                    # FastAPI application
├── frontend/                   # React/Vite application
├── scripts/                    # Setup and deployment scripts
├── docs/                       # Project documentation
│   └── codebase/               # Codebase reference docs (this folder)
├── docker-compose.yml          # Development orchestration
├── docker-compose.prod.yml     # Production (Traefik + restart policies)
├── docker-compose.staging.yml  # Staging
├── docker-compose.override.yml.example  # Local overrides template
├── Makefile                    # Developer command shortcuts
├── VERSION                     # Semver string (source of truth)
├── .env.example                # All env vars documented with comments
├── .env.production.example     # Production env template
├── CLAUDE.md                   # Agent instructions (also synced to AGENTS.md, GEMINI.md)
└── .github/workflows/          # CI/CD pipelines
```

---

## Backend (`backend/`)

```
backend/
├── app/
│   ├── main.py                 # FastAPI app factory, middleware, Sentry init
│   ├── api/
│   │   └── v1/
│   │       ├── router.py       # Aggregates all sub-routers at /api/v1
│   │       ├── auth.py         # OIDC flow, email/password login, password reset
│   │       ├── users.py        # User CRUD + role assignment
│   │       ├── roles.py        # Role + Permission CRUD
│   │       ├── jobs.py         # Job list, trigger, SSE stream
│   │       ├── audit.py        # Audit event list (read-only)
│   │       ├── dashboard.py    # Aggregated dashboard stats
│   │       ├── workflows.py    # Workflow definitions + instances + transitions
│   │       ├── attachments.py  # File upload/download (S3)
│   │       ├── invites.py      # User invite by email
│   │       ├── notifications.py # Email notification dispatch
│   │       ├── system.py       # System info (version, uptime, DB/Redis health)
│   │       └── health.py       # /health — Docker probe endpoint (root level)
│   ├── auth/
│   │   ├── dependencies.py     # get_current_user, require_permission
│   │   ├── oidc.py             # OIDCClient — discovery, PKCE, JWT validation
│   │   ├── session.py          # SessionManager — Redis-backed signed cookies
│   │   ├── password.py         # bcrypt hash/verify, reset token (itsdangerous)
│   │   └── providers/          # [reserved for provider-specific extensions]
│   ├── audit/
│   │   ├── __init__.py         # Re-exports audit_log
│   │   └── logger.py           # audit_log() helper — non-raising, no commit
│   ├── core/
│   │   ├── config.py           # Settings (pydantic-settings, reads .env)
│   │   ├── celery.py           # Celery app, queue routing config
│   │   ├── logging.py          # JSON structured logging + RequestLoggingMiddleware
│   │   ├── limiter.py          # slowapi rate limiter (200/min global)
│   │   ├── startup.py          # Records process_start_time (imported in main.py)
│   │   └── storage.py          # StorageService singleton — S3/MinIO via boto3
│   ├── db/
│   │   └── base.py             # engine, SessionLocal, Base, get_db()
│   ├── models/
│   │   ├── __init__.py         # Imports all models (required for Alembic autogenerate)
│   │   ├── user.py             # User, AuthAccount
│   │   ├── rbac.py             # Role, Permission, user_roles, role_permissions
│   │   ├── job.py              # Job
│   │   ├── audit.py            # AuditEvent
│   │   ├── workflow.py         # WorkflowDefinition, WorkflowTransition,
│   │   │                       #   WorkflowInstance, WorkflowTransitionHistory
│   │   └── attachment.py       # Attachment
│   ├── schemas/
│   │   ├── user.py             # UserResponse, UserUpdate, UserListResponse, …
│   │   ├── role.py             # RoleResponse, RoleCreate, …
│   │   ├── job.py              # JobResponse, TriggerJobResponse, …
│   │   ├── audit.py            # AuditEventResponse, …
│   │   ├── workflow.py         # WorkflowDefinitionCreate/Update, TransitionRequest, …
│   │   └── system.py           # SystemInfoResponse
│   ├── repositories/
│   │   ├── user.py             # UserRepository
│   │   ├── role.py             # RoleRepository
│   │   ├── job.py              # JobRepository
│   │   ├── audit.py            # AuditRepository
│   │   └── workflow.py         # WorkflowDefinitionRepository, WorkflowInstanceRepository
│   ├── services/
│   │   ├── user.py             # UserService
│   │   ├── role.py             # RoleService
│   │   ├── job.py              # JobService
│   │   ├── email.py            # Email helpers (called from tasks)
│   │   └── workflow.py         # WorkflowService (definitions + state machine)
│   ├── tasks/
│   │   ├── exports.py          # export_users_csv Celery task
│   │   ├── email_tasks.py      # send_email, send_welcome_email, send_job_completed_email
│   │   └── decorators.py       # @job_lifecycle — wraps tasks to update Job lifecycle
│   └── scripts/
│       └── seed.py             # Idempotent seed: permissions, roles, superuser
├── alembic/
│   ├── env.py
│   └── versions/               # Migration files (never hand-edited)
├── tests/
│   ├── conftest.py             # Fixtures: db_session, anon_client, superuser_client
│   ├── test_auth_extended.py
│   ├── test_users.py
│   ├── test_roles.py
│   ├── test_jobs.py
│   ├── test_workflows.py
│   ├── test_audit.py
│   ├── test_dashboard.py
│   ├── test_profile.py
│   ├── test_system.py
│   └── test_health.py
├── pyproject.toml              # Dependencies, pytest config
├── Dockerfile                  # Development image
└── alembic.ini
```

---

## Frontend (`frontend/`)

```
frontend/
├── src/
│   ├── main.tsx                # Entry point — mounts App, initialises i18n
│   ├── App.tsx                 # BrowserRouter + all routes
│   ├── i18n.ts                 # i18next configuration (it default, en fallback)
│   ├── index.css               # Global styles, CSS custom properties (design tokens)
│   ├── lib/
│   │   ├── api.ts              # Axios instance (baseURL=/api/v1, withCredentials)
│   │   └── utils.ts            # cn() (clsx + tailwind-merge)
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx   # Shell: sidebar + top bar + <Outlet>
│   │   │   ├── Sidebar.tsx     # Navigation with permission-gated items
│   │   │   └── ProtectedRoute.tsx  # Redirects to /login if not authenticated
│   │   ├── ui/                 # shadcn/ui primitives: Button, Input, Card, Table,
│   │   │                       #   Badge, TableSkeleton, …
│   │   ├── AttachmentZone.tsx  # Drag-and-drop file upload component
│   │   └── CommandPalette.tsx  # Cmd-K global search palette
│   ├── features/
│   │   ├── auth/
│   │   │   ├── AuthContext.tsx      # React context — user state, loginWithOIDC/Email, logout
│   │   │   ├── LoginPage.tsx
│   │   │   ├── ForgotPasswordPage.tsx
│   │   │   ├── ResetPasswordPage.tsx
│   │   │   └── AcceptInvitePage.tsx
│   │   ├── dashboard/
│   │   │   └── DashboardPage.tsx    # Stats widgets + recent audit events
│   │   ├── users/
│   │   │   ├── api.ts               # getUsers(), deactivateUser(), …
│   │   │   ├── types.ts             # User TypeScript types
│   │   │   ├── UsersPage.tsx        # Table with expandable mobile rows
│   │   │   └── UserDetailPage.tsx
│   │   ├── roles/
│   │   │   ├── api.ts
│   │   │   ├── RolesPage.tsx
│   │   │   └── RoleDetailPage.tsx
│   │   ├── jobs/
│   │   │   ├── api.ts               # triggerExportUsers(), …
│   │   │   ├── JobsPage.tsx
│   │   │   └── JobDetailPage.tsx    # Uses useJobStream for live SSE updates
│   │   ├── audit/
│   │   │   └── AuditPage.tsx
│   │   ├── workflows/
│   │   │   ├── DefinitionsPage.tsx
│   │   │   ├── DefinitionDetailPage.tsx
│   │   │   ├── InstancesPage.tsx
│   │   │   └── InstanceDetailPage.tsx
│   │   ├── notifications/
│   │   │   └── NotificationsPage.tsx
│   │   ├── system/
│   │   │   └── SystemPage.tsx
│   │   └── profile/
│   │       └── ProfilePage.tsx
│   ├── hooks/
│   │   ├── usePermission.ts    # usePermission(key) — checks user.permissions[]
│   │   ├── useJobStream.ts     # SSE hook for live job status
│   │   └── useDarkMode.ts      # Dark mode toggle (persisted in localStorage)
│   ├── locales/
│   │   ├── it/translation.json # Italian (default)
│   │   └── en/translation.json # English (fallback)
│   └── test/
│       ├── setup.ts            # Vitest global setup — mocks react-i18next
│       ├── LoginPage.test.tsx
│       └── SystemPage.test.tsx
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── package.json
├── vite.config.ts
├── tsconfig.app.json
├── components.json             # shadcn/ui config
├── Dockerfile                  # Development image
├── Dockerfile.prod             # Production image (nginx)
└── nginx.prod.conf             # nginx config for SPA + /api proxy
```

---

## Scripts (`scripts/`)

| Script | Make target | Purpose |
|---|---|---|
| `setup.py` | `make setup` | Interactive: personalise project name/slug, create `.env` with generated secrets |
| `finalize.py` | `make finalize` | Branding: replace favicon, primary color tokens |
| `deploy_setup.py` | `make deploy-setup` | Interactive: configure production/staging with Traefik domain, env files |
| `check_ports.py` | `make ports` (called by `make up`) | Auto-assigns free ports, writes `BACKEND_PORT`/`FRONTEND_PORT` to `.env` |
| `start.sh` | `make start` | Combined setup + up |
| `stop.sh` | `make stop` | Docker Compose down |
| `clean.sh` | `make clean` | Remove volumes, images, generated artefacts |
