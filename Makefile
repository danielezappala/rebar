.PHONY: start setup up down migrate migration seed test lint shell logs clean ports up-build deploy-setup deploy-prod deploy-staging sync-agent-docs finalize up-storage

start:
	@bash scripts/start.sh

setup:
	@python3 scripts/setup.py

stop:
	@bash scripts/stop.sh

ports:
	@python3 scripts/check_ports.py

up: ports
	docker compose up -d

up-build: ports
	docker compose up -d --build

down:
	docker compose down

migrate:
	docker compose exec backend alembic upgrade head

migration:
	@read -p "Inserisci il messaggio della migrazione: " msg; \
	docker compose exec backend alembic revision --autogenerate -m "$$msg"

seed:
	docker compose exec backend python app/scripts/seed.py

test:
	docker compose exec backend pytest
	docker compose exec frontend npm test

lint:
	docker compose exec backend ruff check .
	docker compose exec frontend npm run lint

shell:
	docker compose exec backend /bin/bash

logs:
	docker compose logs -f

clean:
	@bash scripts/clean.sh

finalize:
	@python3 scripts/finalize.py

up-storage:
	docker compose --profile storage up -d minio
	@echo "MinIO UI: http://localhost:9001 (minioadmin / minioadmin)"

sync-agent-docs:
	@cp CLAUDE.md AGENTS.md && cp CLAUDE.md GEMINI.md
	@echo "✓ AGENTS.md e GEMINI.md sincronizzati con CLAUDE.md"

deploy-setup:
	@python3 scripts/deploy_setup.py

deploy-prod:
	docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

deploy-staging:
	docker compose -f docker-compose.staging.yml --env-file .env.staging up -d --build

bump:
	@test -n "$(version)" || (echo "Uso: make bump version=X.Y.Z" && exit 1)
	@echo "$(version)" > VERSION
	@sed -i '' 's/^version = .*/version = "$(version)"/' backend/pyproject.toml
	@sed -i '' 's/APP_VERSION: str = .*/APP_VERSION: str = "$(version)"/' backend/app/core/config.py
	@cd frontend && npm version $(version) --no-git-tag-version --allow-same-version > /dev/null
	@echo "✓ Versione aggiornata a $(version) (VERSION, pyproject.toml, config.py, package.json)"
