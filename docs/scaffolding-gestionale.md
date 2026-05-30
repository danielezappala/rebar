# Scaffolding Gestionale — Proposta

Documento di architettura per la base riusabile su cui costruire gestionali. Esclude workflow engine, designer visuale e runtime agentico, che saranno oggetto di un documento separato.

---

## 1. Principi

Lo scaffolding è la base minima comune a *ogni* gestionale che useremo. Quello che entra qui deve servire a più del 90% delle applicazioni. Tutto il resto vive in moduli aggiuntivi opzionali.

Tre regole operative:

1. **Decisioni prese, non aperte.** Ogni scelta tecnica è motivata e fissata. Le alternative restano documentate ma non bloccano lo sviluppo.
2. **Standard, non custom.** Si costruisce custom solo quello che non esiste o non è adeguato. Tutto il resto sono librerie mainstream sostituibili.
3. **Single version.** Frontend, backend e worker condividono la stessa versione semantica nel monorepo. Versioni separate si introdurranno se e quando avremo team o release train separati.

---

## 2. Cosa è dentro, cosa è fuori

**Dentro lo scaffolding:**

- Autenticazione Google OAuth/OIDC con sessione cookie
- Modello utenti, ruoli, permessi (RBAC)
- Jobs asincroni generici (Celery + Redis)
- Audit log
- Message catalog (i18n-ready, italiano primario)
- Email transazionali con template
- Healthcheck (essenziali)
- Pannello System (versione, health)
- Layout frontend standardizzato (sidebar, header, page shell)
- Componenti UI riusabili (tabelle, form, dialog)
- Osservabilità di base (logging strutturato, tracing pronto)

**Fuori dallo scaffolding (moduli/progetti separati):**

- Workflow engine dichiarativo
- Workflow designer visuale
- Runtime agentico AI
- Manual tasks / approvazioni multi-step
- Notification center in-app sofisticato
- Multi-tenancy

---

## 3. Stack tecnologico

### Backend

| Componente | Scelta | Motivazione breve |
|---|---|---|
| Linguaggio | Python 3.12+ | Maturità, ecosistema FastAPI/Pydantic |
| Web framework | FastAPI | Async nativo, OpenAPI gratis, DI pulita |
| ORM | SQLAlchemy 2.x async | Standard de facto, pattern repository chiaro |
| Validation | Pydantic v2 | Integrazione FastAPI |
| Migrations | Alembic | Standard Python |
| DB | PostgreSQL 16 | Maturo, JSONB, full text |
| Auth | Authlib | OIDC compliant, supporto Google diretto |
| Async jobs | Celery 5 | Maturo, multi-queue, retry policy ricche |
| Broker/result | Redis 7 | Stesso strumento per broker + result + cache |
| Logging | structlog | JSON output, contesto strutturato |
| Tracing | OpenTelemetry SDK | Vendor-neutral, exporter configurabile |
| Errori | Sentry SDK | Hook integrato, off di default in dev |

### Frontend

| Componente | Scelta |
|---|---|
| Framework | React 18 + TypeScript strict |
| Build | Vite |
| Styling | Tailwind CSS |
| UI primitives | shadcn/ui (Radix sotto) |
| Routing | React Router v6 |
| Data fetching | TanStack Query |
| Tables | TanStack Table |
| Forms | React Hook Form + Zod |
| HTTP | fetch + wrapper tipizzato |
| Test | Vitest + Testing Library |

### Tooling

- Docker Compose per dev locale
- Dockerfile multi-stage per prod
- Makefile come task runner
- pre-commit hooks (ruff, mypy, prettier, eslint)
- GitHub Actions per CI

---

## 4. Architettura logica

```text
┌──────────────────────────────────────────────┐
│ Browser — React + TS                         │
│ Auth flow, CRUD pages, Jobs, Audit, System   │
└────────────────────┬─────────────────────────┘
                     │ HTTPS / REST
                     ▼
┌──────────────────────────────────────────────┐
│ Backend — FastAPI                            │
│  api/v1, auth, services, repositories        │
│  audit, messages, notifications, health      │
└────────┬──────────────────────┬──────────────┘
         │ SQL                  │ Redis
         ▼                      ▼
┌─────────────────┐     ┌─────────────────────┐
│ PostgreSQL      │     │ Redis (broker+cache)│
└─────────────────┘     └──────────┬──────────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │ Celery Workers       │
                        │ default, emails,     │
                        │ imports, exports,    │
                        │ maintenance          │
                        └──────────────────────┘
```

Non c'è multi-tenancy. Ogni gestionale è un'istanza con il suo database, il suo Redis e il suo set di worker. Replicare uno stack è banale con Docker Compose o Helm chart equivalente.

---

## 5. Modello dati

```text
users
├── id, email, full_name, avatar_url
├── is_active, is_superuser
├── last_login_at
└── created_at, updated_at

auth_accounts
├── id, user_id (FK users)
├── provider, provider_subject (unique con provider)
├── provider_email, provider_name, provider_avatar_url
└── created_at, updated_at

roles
├── id, key (unique), name, description
└── is_system_role  -- ruoli built-in non eliminabili

permissions
├── id, key (unique, formato: domain.action)
└── description

user_roles            -- many-to-many
role_permissions      -- many-to-many

jobs
├── id, celery_task_id (indexed)
├── type, status, progress (0-100)
├── payload (jsonb), result (jsonb), error (text)
├── created_by (FK users, nullable)
├── task_name
├── created_at, started_at, finished_at
└── INDEX (status, created_at)

audit_log
├── id, actor_user_id (FK users, nullable)
├── action (formato: domain.action)
├── entity_type, entity_id
├── message_key, message_params (jsonb)
├── metadata (jsonb)
├── ip_address, user_agent
├── created_at
└── INDEX (created_at), INDEX (entity_type, entity_id)

notification_templates
├── id, key, version, locale, channel
├── subject_template, body_template, body_html_template
├── is_active
├── created_at, updated_at
└── UNIQUE (key, version, locale, channel)

notifications
├── id, template_key, template_version
├── recipient_user_id (FK users)
├── channel, status
├── payload (jsonb)
├── rendered_subject, rendered_body
├── sent_at, error
└── created_at
```

**Note di design:**

- `permissions.key` con formato puntato (`users.read`, `users.write`). Convenzione semplice, niente gerarchie.
- `audit_log.entity_type` è una stringa, non FK polimorfica. Pattern "loose join" — interroghi per `entity_type='user' AND entity_id=42`. Più semplice da estendere, meno integrità referenziale (l'audit deve sopravvivere alla cancellazione dell'entità).
- `audit_log` salva `message_key + params`, non testo già renderizzato. Il rendering è lato lettura.
- `jobs.payload` e `result` sono JSONB ma con cap di dimensione (default 1 MB). Risultati grandi vanno in storage esterno.

---

## 6. Autenticazione e autorizzazione

### Decisioni prese

| Punto | Decisione |
|---|---|
| Provider iniziale | Google OAuth 2.0 / OIDC |
| Astrazione provider | `AuthProvider` interfaccia, Google è una implementazione |
| Sessione | Cookie `HttpOnly`, `Secure`, `SameSite=Lax` |
| Token JWT | No. Sessione server-side con ID firmato in cookie |
| Storage sessione | Redis (TTL configurabile, default 7 giorni con sliding) |
| Logout | Invalidazione lato server (rimozione chiave Redis) |
| CSRF | Double-submit cookie su mutazioni se frontend/backend su domini diversi |
| Domain allowlist | Configurabile via env, default `*` solo in dev |
| Auto-create utenti | Configurabile, default `false` in prod |
| Ruolo default | Configurabile, default `viewer` |

### Flusso

```text
React → GET /api/v1/auth/google/login
              ↓ 302
       Google OAuth
              ↓
       GET /api/v1/auth/google/callback?code=...
              ↓
       Backend verifica id_token, estrae sub stabile
              ↓
       Upsert auth_accounts → resolve user (allowlist check)
              ↓
       Crea sessione Redis, set cookie
              ↓
       302 → /frontend
```

### Permessi base inclusi nel seed

```text
# Users & roles
users.read, users.write, users.delete
roles.read, roles.write

# Jobs
jobs.read, jobs.retry

# Audit
audit.read

# System
system.health.read
system.version.read
system.workers.read
```

### Ruoli built-in nel seed

| Ruolo | Permessi |
|---|---|
| `superuser` | tutti (gestito via flag `is_superuser`, non via tabella) |
| `admin` | tutti tranne `is_superuser` |
| `editor` | `*.read` + `*.write` su entità funzionali |
| `viewer` | solo `*.read` |

I gestionali concreti aggiungono permessi e ruoli specifici via migration applicativa.

---

## 7. Jobs asincroni

Lo scaffolding fornisce l'infrastruttura Celery + Redis e la **tabella jobs** come strato funzionale. Non fornisce un workflow engine.

### Code

```text
default       — task generici
emails        — invio email
exports       — generazione file (CSV, Excel, PDF)
imports       — import dati batch
maintenance   — task periodici, cleanup
```

### Pattern task

Ogni task Celery scrive nella tabella `jobs` per renderlo visibile all'utente:

```python
@celery_app.task(bind=True, name="exports.users_csv")
def export_users_csv(self, job_id: str, filters: dict) -> dict:
    with job_lifecycle(job_id, self.request.id) as job:
        # job.update_progress(20)
        # ... logica ...
        return {"file_url": "..."}
```

`job_lifecycle` è un context manager fornito dallo scaffolding che gestisce stato, errori, timing.

### API jobs

```text
GET    /api/v1/jobs                  — lista (paginata, filtrabile per tipo/stato)
GET    /api/v1/jobs/{id}             — dettaglio
POST   /api/v1/jobs/{id}/retry       — riavvio (richiede permesso)
```

### Pagina UI

Una sola pagina `/jobs` con tabella, filtri (tipo, stato, data), refresh polling. Dettaglio in side panel.

### Retention

Configurabile via env, default:

```text
JOBS_RETENTION_DAYS=30
JOBS_RESULT_RETENTION_DAYS=7   # dopo, result viene troncato ma row resta
```

Task di maintenance schedulato giornaliero.

---

## 8. Audit log

Pattern: decoratore + emissione esplicita.

```python
@audit("users.created")
async def create_user(...) -> User:
    ...
```

Il decoratore intercetta successo/fallimento, estrae actor da contesto request, scrive `audit_log` con `message_key` e `params`. Su errore non scrive (l'audit registra solo azioni andate a buon fine; tentativi falliti vanno nei log applicativi).

Per emissioni manuali (es. login):

```python
await audit_service.emit(
    action="auth.login.success",
    actor_user_id=user.id,
    message_key="audit.auth.login_success",
    message_params={"provider": "google"},
)
```

### Eventi tracciati dallo scaffolding

```text
auth.login.success, auth.login.denied, auth.logout
users.created, users.updated, users.deactivated, users.deleted
roles.created, roles.updated, roles.deleted
roles.assigned, roles.revoked
permissions.denied  -- solo se autenticato e autorizzato male
```

Gli eventi applicativi specifici li aggiunge ogni gestionale.

### Pagina UI

`/audit` con tabella, filtri (azione, attore, entità, data), export CSV. Solo per chi ha `audit.read`.

---

## 9. Message catalog

Tengo questa parte sostanzialmente come nel tuo documento originale, perché era una delle cose fatte bene. Versione semplificata:

### Convenzione chiavi

```text
<domain>.<entity>.<event_or_state>

esempi:
auth.login.success
users.create.success
validation.required_field
job.export.completed
audit.users.created
email.welcome.subject
```

### Storage backend

```text
backend/app/messages/
  catalog.py            # loader + renderer
  schemas.py
  locales/
    it.yaml             # un file per locale
    en.yaml
```

Un solo file per locale, tutti i domini concatenati. Più semplice da revisionare in PR, niente split-brain tra file per dominio. Se il file cresce troppo, si splitta in seconda iterazione.

```yaml
# it.yaml
auth:
  login:
    success: "Accesso effettuato come {full_name}."
    denied_domain: "Il dominio email {domain} non è autorizzato."

validation:
  required_field: "Il campo {field} è obbligatorio."
```

### Rendering

`catalog.render("auth.login.success", {"full_name": "Mario"}, locale="it")` → testo finale.

Path parametri tra graffe singole (`{field}`), no template engine completo (Jinja è overkill per messaggi corti). Se serve logica condizionale, si scrivono due chiavi.

### Frontend

Mirror della struttura, file `.ts` con object literal tipizzato. Hook `useMessage("key", params)` o helper `t("key", params)`.

### Email templates

Stessa logica ma con due campi (subject + body). Body può essere markdown (rendering via `markdown-it`) o HTML semplice. No engine pesante.

```yaml
email:
  welcome:
    subject: "Benvenuto in {app_name}"
    body: |
      Ciao {full_name},
      
      Il tuo account è attivo. Puoi accedere a {app_url}.
```

### Error payload standard

Errori validation/business dal backend:

```json
{
  "error": {
    "code": "validation.required_field",
    "message_key": "validation.required_field",
    "params": {"field": "email"},
    "field": "email"
  }
}
```

Errori di sistema → 500 con un messaggio generico, dettagli nei log + Sentry.

---

## 10. Healthcheck

Tre endpoint, non sei.

```text
GET /health/live         — process is up (no deps)
GET /health/ready        — può servire traffico (db + redis + migrations)
GET /api/v1/system/health  — admin, dettaglio aggregato
```

### `/health/live`

Risposta sempre 200 se il processo risponde. Niente check.

### `/health/ready`

Verifica:
- PostgreSQL `SELECT 1`
- Redis `PING`
- Alembic current revision == head revision

200 se tutto ok, 503 altrimenti. Usato da Docker/k8s probes.

### `/api/v1/system/health` (admin)

Aggregato con stati `ok | warning | error`. Include i tre check di sopra più:
- Celery workers online (almeno uno per coda richiesta)
- Latenze indicative

Non chiama servizi esterni. Niente "ping Google", niente "test SMTP". Quelli sono azioni admin separate (`POST /api/v1/system/test-email`).

---

## 11. System / version

Single version applicativa. File `VERSION` nel repo, letto a build time, iniettato in:
- Backend (`/api/v1/system/version`)
- Frontend (build-time env)
- Worker (stessa codebase backend, stessa versione)

```json
GET /api/v1/system/version
{
  "version": "0.4.2",
  "build": "2026.05.15-a1b2c3d",
  "commit": "a1b2c3d",
  "build_date": "2026-05-15T09:30:00Z",
  "environment": "production",
  "database": {
    "alembic_current": "abc123",
    "alembic_head": "abc123",
    "migration_status": "up_to_date"
  }
}
```

Sidebar footer mostra `v0.4.2`. Pagina `/system` mostra dettaglio completo a chi ha `system.version.read`.

---

## 12. Struttura repository

Monorepo. Niente sub-moduli git, niente complicazioni.

```text
scaffolding/
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   │   ├── auth.py
│   │   │   ├── users.py
│   │   │   ├── roles.py
│   │   │   ├── jobs.py
│   │   │   ├── audit.py
│   │   │   ├── system.py
│   │   │   └── health.py
│   │   ├── auth/
│   │   │   ├── providers/
│   │   │   │   ├── base.py
│   │   │   │   └── google.py
│   │   │   ├── dependencies.py
│   │   │   ├── permissions.py
│   │   │   ├── service.py
│   │   │   └── session.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── celery.py
│   │   │   ├── logging.py
│   │   │   ├── tracing.py
│   │   │   └── version.py
│   │   ├── db/
│   │   │   ├── base.py
│   │   │   ├── session.py
│   │   │   └── migrations/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── messages/
│   │   ├── notifications/
│   │   ├── audit/
│   │   ├── health/
│   │   ├── workers/
│   │   │   └── tasks/
│   │   └── main.py
│   ├── tests/
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   ├── data/
│   │   │   ├── forms/
│   │   │   └── feedback/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── roles/
│   │   │   ├── jobs/
│   │   │   ├── audit/
│   │   │   └── system/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── messages/
│   │   ├── types/
│   │   └── styles/
│   ├── tests/
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── docker-compose.override.yml.example
├── .env.example
├── Makefile
├── VERSION
└── README.md
```

---

## 13. Docker Compose

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: app
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
    ports: ["5432:5432"]
    volumes: ["postgres_data:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 10s

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s

  backend:
    build: ./backend
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    env_file: .env
    ports: ["8000:8000"]
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health/live"]
      interval: 30s

  worker:
    build: ./backend
    command: celery -A app.core.celery worker -l info -Q default,emails,exports,imports,maintenance
    env_file: .env
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }

  beat:
    build: ./backend
    command: celery -A app.core.celery beat -l info
    env_file: .env
    depends_on: [redis]

  flower:
    build: ./backend
    command: celery -A app.core.celery flower --port=5555 --basic_auth=${FLOWER_BASIC_AUTH}
    env_file: .env
    ports: ["5555:5555"]
    depends_on: [redis]
    profiles: ["debug"]

  frontend:
    build: ./frontend
    ports: ["5173:5173"]
    depends_on: [backend]

volumes:
  postgres_data:
```

Flower è in profilo `debug`: si avvia con `docker compose --profile debug up`, non in default. In prod va dietro auth/proxy, non esposto direttamente.

---

## 14. Migrations e dev workflow

### Migrations

Alembic con un solo head. Expand/contract documentato per cambi schema su tabelle grandi:

1. **Expand**: aggiungi colonna nullable
2. **Backfill**: task Celery o script una tantum
3. **Contract**: rendi colonna NOT NULL, rimuovi vecchia

Migration file naming: `YYYYMMDD_HHMM_<slug>.py`.

`POST /api/v1/system/migrations/status` (admin) mostra current/head/pending.

### Makefile

```makefile
make up          # docker compose up
make down        # docker compose down
make migrate     # alembic upgrade head
make migration   # alembic revision --autogenerate -m "..."
make seed        # seed iniziale (ruoli, permessi, superuser)
make test        # pytest + vitest
make lint        # ruff + mypy + eslint + prettier
make shell       # python shell con session db
```

### Seed iniziale

Script `app/db/seed.py` esegue:
- Inserimento `permissions` da catalogo
- Inserimento ruoli built-in con associazioni
- Creazione utente superuser da env (`INITIAL_SUPERUSER_EMAIL`)
- Inserimento template email di sistema

Idempotente: gira al primo deploy e successivi senza duplicare.

---

## 15. Test

**Backend:**

- Unit (servizi, repository) con `pytest` + `factory_boy` + `pytest-asyncio`
- Integration (API end-to-end) con `httpx.AsyncClient` su app FastAPI + DB di test (transazione per test, rollback)
- Coverage target 70% sui servizi, non sull'API layer (che è sottile)

**Frontend:**

- Unit/component con Vitest + Testing Library
- Mock API con MSW per i test componenti

**E2E:**

- Playwright, smoke tests:
  - Login Google (con OAuth mock)
  - Lista utenti
  - Creazione ruolo
  - Lancio job export, verifica completamento

Pipeline CI: lint → unit → integration → build → e2e smoke su docker compose effimero.

---

## 16. Osservabilità

| Cosa | Strumento | Default scaffolding |
|---|---|---|
| Logging | structlog → JSON su stdout | abilitato |
| Tracing | OpenTelemetry SDK | strumentato, exporter `console` di default; in prod si configura OTLP |
| Errori | Sentry SDK | hook presente, DSN da env (vuoto = no-op) |
| Metriche | Prometheus client | endpoint `/metrics` esposto, scrape opzionale |
| Request ID | middleware | iniettato in log + risposta |

Niente vendor lock-in. Lo scaffolding è strumentato; chi deploya decide dove mandare i segnali.

---

## 17. Roadmap implementativa

Stime per **1 sviluppatore senior full-time** sullo scaffolding nudo. Raddoppia se part-time o con context switch.

| Sprint | Durata | Obiettivo |
|---|---|---|
| 1 | 1 sett | Bootstrap: monorepo, docker-compose, FastAPI hello, React shell, Vite, Tailwind, shadcn/ui setup |
| 2 | 1 sett | Auth Google end-to-end: provider, sessione Redis, callback, `/me`, login page, route protection |
| 3 | 2 sett | Users + Roles + Permissions: backend CRUD, seed, frontend pages, RBAC dependencies |
| 4 | 1 sett | Jobs: Celery setup, tabella jobs, decoratore lifecycle, task demo export CSV, UI lista jobs |
| 5 | 1 sett | Audit log: decoratore, tabella, API, pagina UI con filtri |
| 6 | 1 sett | Message catalog: loader, renderer, frontend hook, italiano completo, error payload standard |
| 7 | 1 sett | Notifications: template email, task invio, demo welcome email |
| 8 | 1 sett | Healthcheck + System pages |
| 9 | 1 sett | Tests + CI: copertura unit/integration, e2e smoke, GitHub Actions |
| 10 | 1 sett | Polish, documentazione, primo gestionale di esempio in `examples/` |

**Totale realistico: 10-11 settimane** per scaffolding pronto e documentato. In pratica probabilmente 13-15 considerando interruzioni.

Confronta col documento originale: scaffolding + workflow engine + agenti onestamente sono 8-12 mesi/persona, non 5 fasi.

---

## 18. Decisioni esplicite (corrispondono ai punti aperti del documento originale)

| # | Punto originale | Decisione |
|---|---|---|
| 1 | Cookie vs JWT | Cookie HttpOnly + sessione Redis |
| 2 | Solo Google o OIDC generico | Solo Google, interfaccia `AuthProvider` astratta |
| 3 | Redis broker+result | Sì, stesso Redis, db Redis separati (broker=0, result=1, sessioni=2, cache=3) |
| 4 | Retention | Jobs 30gg (row), result 7gg, audit 365gg, sessioni 7gg sliding |
| 5 | Flower esposizione | Solo profilo `debug` in dev, dietro proxy auth in prod |
| 6 | Workflow engine custom vs altro | **Fuori scope scaffolding** — decisione separata |
| 7 | DSL limits | **Fuori scope scaffolding** |
| 8 | Versioning separato componenti | No, single version monorepo |
| 9 | Storicizzazione versioni | Solo su `jobs` (worker_version, task_name) |
| 10 | Definizioni in db o git | **Fuori scope scaffolding** |
| 11 | Migration/rollback | Alembic + expand/contract pattern documentato |
| 12 | Logging/tracing/osservabilità | structlog + OpenTelemetry + Sentry, vendor-neutral |
| 13 | Naming convention | Documentate in `CONTRIBUTING.md` |
| 14 | Vincoli deploy | Docker compose dev, immagini Docker prod, k8s-ready (probes presenti) |
| 15 | Test minimi | Coverage 70% servizi, integration su API, e2e smoke |

---

## 19. Cosa va nel documento separato

Il documento "Workflow & Agents Platform" coprirà:

- Workflow engine (build vs buy: spike serio prima di decidere)
- DSL YAML e validazione
- Workflow runs, step runs, dependency graph
- Manual tasks / approvazioni
- Workflow designer (se davvero serve, dopo MVP testuale)
- Runtime agentico (framework: spike OpenAI Agents SDK vs Pydantic AI vs LangGraph)
- Tool registry e human approval per tool mutating
- Code Celery dedicate (`agents`, `agent_tools`)
- Tabelle `workflow_*`, `agent_*`, `manual_tasks`

Quel documento dipenderà da questo (eredita auth, jobs, audit, messages, healthcheck), ma vivrà come modulo aggiuntivo non obbligatorio.

---

## 20. Cosa rimane da validare prima di iniziare

Anche con tutte le decisioni prese, due punti meritano una conversazione con chi farà ops/deploy:

1. **Strategia DB per gestionale**: un Postgres per gestionale o un Postgres con schema separati? La proposta è "uno per uno" (massima isolamento, banale da gestire con compose). Da confermare con i vincoli infrastrutturali reali.

2. **Identity provider futuro**: se in roadmap c'è Microsoft Entra ID o un IdP aziendale, conviene saperlo ora per dimensionare l'astrazione `AuthProvider` (oggi è banale, se sai che servirà SAML è un'altra storia).

Tutto il resto si risolve in implementazione.
