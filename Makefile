.PHONY: start setup up down migrate migration seed test lint shell logs clean ports up-build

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
