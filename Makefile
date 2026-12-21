.PHONY: help up down logs ps build-images infra-up infra-down backend-run backend-lint backend-format backend-test backend-build ai-run ai-lint ai-format ai-test web-run web-lint web-format web-test desktop-run desktop-lint desktop-test desktop-build desktop-package-win desktop-package-linux lint format test build

help:
	@echo "== Full Docker stack =="
	@echo "up | down | logs | ps | build-images"
	@echo "== Local dev (per service) =="
	@echo "infra-up | infra-down"
	@echo "backend-run | backend-lint | backend-format | backend-test | backend-build"
	@echo "ai-run | ai-lint | ai-format | ai-test"
	@echo "web-run | web-lint | web-format | web-test"
	@echo "desktop-run | desktop-lint | desktop-test | desktop-build | desktop-package-win | desktop-package-linux"
	@echo "== Aggregate =="
	@echo "lint | format | test | build"

# ---------- Full Docker stack ----------
build-images:
	docker build -t smart-poultry-backend:latest services/backend
	docker build -t smart-poultry-ai:latest services/ai
	docker build -t smart-poultry-web:latest apps/web

up:
	docker compose -f infra/compose.yaml up -d --build

down:
	docker compose -f infra/compose.yaml down

logs:
	docker compose -f infra/compose.yaml logs -f

ps:
	docker compose -f infra/compose.yaml ps

# ---------- Local dev ----------
infra-up:
	docker compose -f infra/compose.yaml up -d mysql

infra-down:
	docker compose -f infra/compose.yaml down

backend-run:
	cd services/backend && ./mvnw spring-boot:run

backend-lint:
	cd services/backend && ./mvnw -q -B validate

backend-format:
	cd services/backend && ./mvnw -q -B spring-javaformat:apply

backend-test:
	cd services/backend && ./mvnw -B test

backend-build:
	cd services/backend && ./mvnw -q -B -DskipTests package

ai-run:
	cd services/ai && uv run python -m app.main

ai-lint:
	cd services/ai && uv run ruff check .

ai-format:
	cd services/ai && uv run ruff format .

ai-test:
	cd services/ai && uv run pytest

web-run:
	cd apps/web && npm run dev

web-lint:
	cd apps/web && npm run lint

web-format:
	cd apps/web && npm run format

web-test:
	cd apps/web && npm test

desktop-run:
	cd apps/desktop && npm run dev

desktop-lint:
	cd apps/desktop && npm run lint

desktop-test:
	cd apps/desktop && npm test

desktop-build:
	cd apps/desktop && npm run build

desktop-package-win:
	cd apps/desktop && npm run package:win

desktop-package-linux:
	cd apps/desktop && npm run package:linux

lint: backend-lint ai-lint web-lint desktop-lint

format: backend-format ai-format web-format

test: backend-test ai-test web-test

build: backend-build