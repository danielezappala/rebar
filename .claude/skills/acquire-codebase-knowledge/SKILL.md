---
name: acquire-codebase-knowledge
description: 'Use this skill when the user asks to map, document, or onboard into this codebase. Trigger for: "map this codebase", "document this architecture", "onboard me", "create codebase docs", "what does this project do". Do NOT trigger for routine feature work, bug fixes, or narrow edits.'
license: MIT
compatibility: 'Requires Python 3.8+ and git. Run scripts/scan.py from the project root.'
metadata:
  version: "1.3-scaffolding"
  adapted-from: 'https://github.com/github/awesome-copilot/tree/main/skills/acquire-codebase-knowledge'
argument-hint: 'Optional: area to focus on — e.g. "architecture only", "testing", "integrations"'
---

# Acquire Codebase Knowledge — Scaffolding Gestionale

Produces seven documents in `docs/codebase/` che coprono tutto il necessario per lavorare efficacemente sul progetto. Documenta solo ciò che è verificabile da file o output di terminale — mai inferire o assumere.

## Contesto del progetto

Questo è uno **scaffolding full-stack** con:
- **Backend**: FastAPI + SQLAlchemy (async) + Alembic + Celery + Redis
- **Frontend**: React 18 + Vite + TypeScript + TanStack Query + Tailwind + shadcn/ui
- **Auth**: OIDC provider-agnostic (Google, Keycloak, Auth0, Entra ID)
- **Infra**: Docker Compose (dev) + Traefik (prod)
- **Pattern chiave**: Repository → Service → Endpoint, audit log, RBAC con `require_permission`

Tieni conto di questi pattern durante la documentazione — sono intenzionali e descritti in `CLAUDE.md`.

## Output richiesto

Prima di concludere devono esistere esattamente questi file in `docs/codebase/`:
`STACK.md`, `STRUCTURE.md`, `ARCHITECTURE.md`, `CONVENTIONS.md`, `INTEGRATIONS.md`, `TESTING.md`, `CONCERNS.md`

Ogni affermazione deve essere tracciabile a file sorgente. Gli sconosciuti vanno marcati `[TODO]`, le decisioni che richiedono intent del team `[ASK USER]`.

## Workflow

```
- [ ] Phase 1: Esegui scan, leggi CLAUDE.md e README.md
- [ ] Phase 2: Indaga ogni area documentale
- [ ] Phase 3: Popola i sette documenti in docs/codebase/
- [ ] Phase 4: Valida, presenta findings, risolvi [ASK USER]
```

### Phase 1: Scan e lettura intent

1. Esegui lo scan dalla root del progetto:
   ```bash
   python3 .claude/skills/acquire-codebase-knowledge/scripts/scan.py \
     --output docs/codebase/.codebase-scan.txt
   ```

2. Leggi in ordine: `CLAUDE.md`, `README.md`, `docs/scaffolding-gestionale.md` (se presente).

3. Riassumi l'intent dichiarato prima di leggere il codice sorgente.

### Phase 2: Indagine

Usa l'output dello scan per rispondere alle domande per ciascuno dei sette template.
Carica `references/inquiry-checkpoints.md` per la lista completa per template.

**Hint specifici per questo progetto:**
- Pattern architetturale: leggi `backend/app/repositories/`, `backend/app/services/`, `backend/app/api/v1/`
- Auth: `backend/app/auth/` — OIDC, session cookie, `require_permission`
- Task async: `backend/app/tasks/` — Celery con NullPool (critico)
- Frontend features: `frontend/src/features/<domain>/` — api.ts, types.ts, Page.tsx
- Seed e permessi: `backend/app/scripts/seed.py`
- Deploy: `docker-compose.yml`, `docker-compose.prod.yml`, `docker-compose.staging.yml`
- Script utente: `scripts/setup.py`, `scripts/finalize.py`, `scripts/deploy_setup.py`

### Phase 3: Popola i template

Copia ogni template da `assets/templates/` in `docs/codebase/`. Riempi in quest'ordine:

1. **STACK.md** — linguaggi, runtime, framework, dipendenze prod vs dev
2. **STRUCTURE.md** — layout directory, entry point, file chiave
3. **ARCHITECTURE.md** — layer (Repository/Service/Endpoint), pattern dati, Celery flow
4. **CONVENTIONS.md** — naming, formato permission key, pattern commit, i18n, mobile responsive
5. **INTEGRATIONS.md** — OIDC, PostgreSQL, Redis, Celery, S3/MinIO, Sentry, SMTP, Traefik
6. **TESTING.md** — pytest (backend), vitest (frontend), fixture pattern, coverage threshold
7. **CONCERNS.md** — debito tecnico, rischi sicurezza, aree a bassa coverage, TODO aperti

### Phase 4: Valida e presenta

1. Valida ogni doc contro `references/inquiry-checkpoints.md`
2. Per ogni claim non banale, conferma che esista almeno un riferimento a file
3. Correggi e ri-valida finché tutti e sette i doc passano

Poi presenta un summary, elenca ogni `[ASK USER]` come domanda numerata, e segnala divergenze Intent vs Realtà.

## Gotcha specifici per questo scaffolding

- **`.personalized` non in git**: indica se il progetto è stato personalizzato. Se assente, il nome è ancora "Scaffolding Gestionale".
- **`.env` non in git**: leggi `.env.example` per scoprire le variabili richieste.
- **NullPool in Celery**: è una scelta intenzionale critica — non documentarla come bug o anomalia.
- **`flush()` nei repository, `commit()` solo negli endpoint**: pattern deliberato — documentalo in ARCHITECTURE.md e CONVENTIONS.md.
- **`check_ports.py` in make up**: lo script auto-modifica `BACKEND_PORT` e `FRONTEND_PORT` nel `.env` — può sorprendere.
- **Dockerfile condiviso tra servizi**: `backend`, `worker`, `beat`, `flower` usano lo stesso build context `./backend`.
- **Frontend porta dinamica**: `FRONTEND_PORT` può cambiare ad ogni `make up` se le porte sono occupate da Colima o altre app.
