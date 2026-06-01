# INTEGRATIONS.md — External Integrations

## Authentication — OIDC (OpenID Connect)

**Module**: `backend/app/auth/oidc.py` + `backend/app/auth/session.py`

The scaffold uses a **provider-agnostic OIDC client** that works with any OIDC-compliant provider.

| Setting | Description |
|---|---|
| `OIDC_ISSUER` | Issuer URL (e.g., `https://accounts.google.com`, `https://keycloak.example.com/realms/myrealm`) |
| `OIDC_CLIENT_ID` | OAuth 2.0 client ID from the provider |
| `OIDC_CLIENT_SECRET` | Client secret (optional for public clients) |
| `OIDC_REDIRECT_URI` | Callback URL — must match the provider's allowed redirect URIs |
| `OIDC_SCOPES` | Space-separated scopes (default: `openid email profile`) |

**How it works**:
- Reads the discovery document from `{OIDC_ISSUER}/.well-known/openid-configuration` (cached 1 hour).
- Uses PKCE (S256) — no server-side secret required for the auth code exchange.
- Validates the ID token using JWKS (cached 1 hour via `PyJWKClient`).
- Supported algorithms: RS256, ES256.
- State + PKCE verifier stored in Redis for 5 minutes.

**Provider examples**:
```
# Google
OIDC_ISSUER=https://accounts.google.com

# Auth0
OIDC_ISSUER=https://<tenant>.auth0.com

# Keycloak
OIDC_ISSUER=https://keycloak.example.com/realms/<realm>

# Microsoft Entra ID (Azure AD)
OIDC_ISSUER=https://login.microsoftonline.com/<tenant-id>/v2.0
```

**Allowed Callback URL** to configure in the provider:
```
http://localhost:8000/api/v1/auth/oidc/callback   (development)
https://<domain>/api/v1/auth/oidc/callback         (production)
```

---

## Database — PostgreSQL

**Driver**: asyncpg via SQLAlchemy 2.0 async

| Setting | Default | Description |
|---|---|---|
| `POSTGRES_SERVER` | `postgres` | Hostname (use `postgres` in Docker, `localhost` outside) |
| `POSTGRES_USER` | `app` | Database user |
| `POSTGRES_PASSWORD` | `app` | Database password |
| `POSTGRES_DB` | `app` | Database name |
| `SQLALCHEMY_DATABASE_URI` | — | Override entire URI (used in tests) |

The connection URL is constructed as:
```
postgresql+asyncpg://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{POSTGRES_SERVER}/{POSTGRES_DB}
```

Connection pool: `pool_pre_ping=True` (detects stale connections). Celery tasks must always use `NullPool` — see ARCHITECTURE.md.

---

## Redis

**Client**: redis-py (synchronous client for SessionManager; async engine in Celery)

| Setting | Default | Description |
|---|---|---|
| `REDIS_HOST` | `redis` | Hostname (use `redis` in Docker, `localhost` outside) |
| `REDIS_PORT` | `6379` | Port |

Redis database allocation:
- **DB 0**: Celery broker
- **DB 1**: Celery result backend
- **DB 2**: Session store (TTL: 7 days, sliding window)

---

## Celery (task queue)

**Module**: `backend/app/core/celery.py`

| Setting | Value |
|---|---|
| Broker | `redis://{REDIS_HOST}:{REDIS_PORT}/0` |
| Backend | `redis://{REDIS_HOST}:{REDIS_PORT}/1` |
| Serializer | JSON |
| Timezone | UTC |

Worker command (in docker-compose.yml):
```
celery -A app.core.celery worker -l info -Q default,emails,exports,imports,maintenance
```

Beat command (for scheduled tasks):
```
celery -A app.core.celery beat -l info
```

**Flower** (task monitoring UI) is available at port 5555 with `--profile debug`. Basic auth configured via `FLOWER_BASIC_AUTH`.

---

## File Storage — S3 / MinIO

**Module**: `backend/app/core/storage.py`

| Setting | Default | Description |
|---|---|---|
| `STORAGE_ENDPOINT_URL` | `None` | Override endpoint (set to MinIO URL in dev, `None` for real AWS S3) |
| `STORAGE_ACCESS_KEY` | `minioadmin` | AWS access key or MinIO root user |
| `STORAGE_SECRET_KEY` | `minioadmin` | AWS secret key or MinIO root password |
| `STORAGE_BUCKET` | `scaffolding` | Bucket name (auto-created if missing) |
| `STORAGE_REGION` | `us-east-1` | AWS region (ignored by MinIO) |
| `STORAGE_PUBLIC_URL` | `None` | Base public URL if bucket is public |

Development: MinIO is available with `docker compose --profile storage up -d`. Console at `http://localhost:9001`.

Production: Set `STORAGE_ENDPOINT_URL` to empty/unset (real AWS S3) and provide real `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY`.

Object keys follow the pattern: `uploads/{8-char-hex}_{slugified_filename}`.

Pre-signed URLs are valid for 1 hour by default.

---

## Email — SMTP

**Module**: `backend/app/tasks/email_tasks.py` (Celery tasks) + `backend/app/services/email.py`

| Setting | Default | Description |
|---|---|---|
| `EMAILS_ENABLED` | `False` | Set `True` to actually send emails |
| `SMTP_HOST` | `mailhog` | SMTP server hostname |
| `SMTP_PORT` | `1025` | SMTP port |
| `SMTP_FROM` | `noreply@scaffolding.local` | Sender address |
| `SMTP_TLS` | `False` | Set `True` for SMTP_SSL (port 465) |
| `SMTP_USER` | — | Username (leave blank for unauthenticated SMTP) |
| `SMTP_PASSWORD` | — | Password |

Development: Mailhog catches all outgoing email. Available with `--profile debug`. UI at `http://localhost:8025`.

When `EMAILS_ENABLED=False`, tasks log a warning and skip sending — they do not raise errors. This allows the full app to run in development without SMTP configuration.

Celery task names for email:
- `emails.send_email` — generic HTML + plain text email
- `emails.send_welcome_email` — welcome email on account creation
- `emails.send_job_completed_email` — job status notification

---

## Error tracking — Sentry

**SDK**: `sentry-sdk[fastapi]` (backend) + `@sentry/react` (frontend)

| Setting | Description |
|---|---|
| `SENTRY_DSN` | Leave blank to disable. Format: `https://<key>@<org>.ingest.sentry.io/<project>` |
| `SENTRY_TRACES_SAMPLE_RATE` | Performance tracing sample rate (default: `0.1` = 10%) |

Sentry is initialised in `backend/app/main.py` only when `SENTRY_DSN` is set:

```python
if settings.SENTRY_DSN:
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.ENVIRONMENT,
        release=settings.APP_VERSION,
        traces_sample_rate=settings.SENTRY_TRACES_SAMPLE_RATE,
        send_default_pii=False,
    )
```

---

## Traefik (production reverse proxy)

Used in `docker-compose.prod.yml` and `docker-compose.staging.yml`.

| Setting | Description |
|---|---|
| `DOMAIN` | Public domain (e.g., `app.example.com`) |
| `APP_SLUG` | Short identifier for Traefik router names (e.g., `myapp`) |
| `TRAEFIK_CERTRESOLVER` | Let's Encrypt cert resolver name (default: `letsencrypt`) |
| `TRAEFIK_NETWORK` | External Docker network shared with Traefik (default: `traefik-public`) |

Routing rules:
- `Host({DOMAIN}) && PathPrefix(/api)` → backend service (priority 10)
- `Host({DOMAIN})` → frontend service (priority 1)

TLS is terminated at Traefik with automatic Let's Encrypt certificates.

The `deploy-setup` script (`make deploy-setup`) interactively configures these values and generates `.env.production` / `.env.staging`.

---

## GitHub Actions CI

Defined in `.github/workflows/ci.yml`.

Triggers: push to `main`, pull requests to `main`.

Jobs:
- `backend-test`: spins up `postgres:16` + `redis:7-alpine` as service containers, runs ruff lint + pytest with coverage ≥ 65%.
- `frontend-test`: runs eslint + vitest.
- `frontend-build`: verifies `npm run build` completes without errors.

CI environment variables for backend tests:
```
SQLALCHEMY_DATABASE_URI=postgresql+asyncpg://app:app@localhost/app_test
ENVIRONMENT=test
SESSION_SECRET_KEY=ci-test-secret-key
```

`ENVIRONMENT=test` skips the `OIDC_CLIENT_ID` validation check in `Settings`.
