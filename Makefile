COMPOSE := docker compose --env-file .env.development -f docker-compose.dev.yml

.PHONY: help env configure bootstrap-env setup dev down down-v logs logs-web shell-api shell-web shell-db \
	deps-sync test-api test-api-integration typecheck-api lint-api db-generate db-migrate db-deploy db-seed db-reset-admin-password db-studio wait-db wait-api \
	test-web typecheck-web lint-web

help: ## List available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-12s %s\n", $$1, $$2}'

env: ## Initialize .env.development once (interactive wizard or PROJECT_NAME/APP_NAME/WEB_PORT/API_PORT/DB_PORT/STUDIO_PORT)
	@PROJECT_NAME="$(PROJECT_NAME)" APP_NAME="$(APP_NAME)" WEB_PORT="$(WEB_PORT)" API_PORT="$(API_PORT)" DB_PORT="$(DB_PORT)" STUDIO_PORT="$(STUDIO_PORT)" ./scripts/init-env.sh

configure: ## Reconfigure project identity and host ports in .env.development
	@PROJECT_NAME="$(PROJECT_NAME)" APP_NAME="$(APP_NAME)" WEB_PORT="$(WEB_PORT)" API_PORT="$(API_PORT)" DB_PORT="$(DB_PORT)" STUDIO_PORT="$(STUDIO_PORT)" ./scripts/init-env.sh --force

bootstrap-env: ## Create the private one-shot seed environment if missing
	@test -f .env.bootstrap || (cp .env.bootstrap.example .env.bootstrap && chmod 600 .env.bootstrap && echo "Created .env.bootstrap — replace documented placeholders")

setup: env ## First run: build + up + wait for db and api
	$(COMPOSE) build
	$(COMPOSE) up -d
	@$(MAKE) --no-print-directory wait-db
	@$(MAKE) --no-print-directory wait-api
	@echo "Setup complete."

dev: env ## Start containers (no rebuild)
	$(COMPOSE) up -d

down: ## Stop containers
	$(COMPOSE) down

down-v: ## Stop containers and delete volumes (resets DB)
	$(COMPOSE) down -v

logs: ## Tail API logs
	$(COMPOSE) logs -f api

logs-web: ## Tail Web logs
	$(COMPOSE) logs -f web

shell-api: ## Shell inside API container
	$(COMPOSE) exec api sh

shell-web: ## Shell inside Web container
	$(COMPOSE) exec web sh

shell-db: ## psql inside DB container
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

deps-sync: env ## Install deps and regenerate pnpm-lock.yaml inside Docker
	$(COMPOSE) run --rm deps pnpm install

test-api: ## Run API unit tests inside Docker
	$(COMPOSE) run --rm --no-deps api pnpm --filter @platform/api test

test-api-integration: ## Run API PostgreSQL integration tests in an ephemeral database
	@set -eu; \
	trap '$(COMPOSE) rm -sf integration-db >/dev/null 2>&1 || true' EXIT; \
	$(COMPOSE) run --rm integration

typecheck-api: ## Run API type checking inside Docker
	$(COMPOSE) run --rm --no-deps api pnpm --filter @platform/api typecheck

lint-api: ## Run API linting inside Docker
	$(COMPOSE) run --rm --no-deps api pnpm --filter @platform/api lint

test-web: ## Run Web unit tests inside Docker
	$(COMPOSE) run --rm --no-deps web pnpm --filter @platform/web test

typecheck-web: ## Run Web type checking inside Docker
	$(COMPOSE) run --rm --no-deps web pnpm --filter @platform/web typecheck

lint-web: ## Run Web linting inside Docker
	$(COMPOSE) run --rm --no-deps web pnpm --filter @platform/web lint

db-migrate: ## Create + apply migration: make db-migrate name=Init
	@test -n "$(name)" || (echo "Usage: make db-migrate name=MigrationName" && exit 1)
	$(COMPOSE) run --rm api pnpm --filter @platform/api db:migrate --name $(name)

db-generate: ## Generate Prisma Client inside Docker
	$(COMPOSE) run --rm --no-deps api pnpm --filter @platform/api exec prisma generate

db-deploy: ## Apply existing migrations
	$(COMPOSE) run --rm api pnpm --filter @platform/api db:deploy

db-seed: ## Bootstrap the first tenant and admin from explicit BOOTSTRAP_* variables
	@test -f .env.bootstrap || (echo "Missing .env.bootstrap — run 'make bootstrap-env' and set its values" && exit 1)
	@for key in BOOTSTRAP_TENANT_SLUG BOOTSTRAP_TENANT_NAME BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD; do \
		grep -q "^$$key=." .env.bootstrap || (echo "Missing $$key in .env.bootstrap" && exit 1); \
	done
	@chmod 600 .env.bootstrap
	$(COMPOSE) run --rm seed

db-reset-admin-password: ## Reset the configured tenant admin password from .env.bootstrap
	@test -f .env.bootstrap || (echo "Missing .env.bootstrap — run 'make bootstrap-env' and set its values" && exit 1)
	@for key in BOOTSTRAP_TENANT_SLUG BOOTSTRAP_TENANT_NAME BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD; do \
		grep -q "^$$key=." .env.bootstrap || (echo "Missing $$key in .env.bootstrap" && exit 1); \
	done
	@chmod 600 .env.bootstrap
	$(COMPOSE) run --rm seed pnpm --filter @platform/api db:reset-admin-password

db-studio: ## Prisma Studio on http://localhost:5560 (STUDIO_HOST_PORT)
	$(COMPOSE) exec api pnpm --filter @platform/api db:studio --port 5555 --browser none

wait-db:
	@printf "Waiting for db"; i=0; \
	until $(COMPOSE) exec -T db sh -c 'pg_isready -U "$$POSTGRES_USER"' >/dev/null 2>&1; do \
		i=$$((i+1)); if [ $$i -ge 60 ]; then echo " timeout (60s)"; exit 1; fi; \
		printf "."; sleep 1; \
	done; echo " ok"

wait-api:
	@API_PORT=$$(grep -E '^API_HOST_PORT=' .env.development 2>/dev/null | cut -d= -f2); \
	API_PORT=$${API_PORT:-3101}; \
	printf "Waiting for api (http://localhost:$$API_PORT/health)"; i=0; \
	until curl -fsS "http://localhost:$$API_PORT/health" >/dev/null 2>&1; do \
		i=$$((i+1)); if [ $$i -ge 120 ]; then echo " timeout (120s)"; exit 1; fi; \
		printf "."; sleep 1; \
	done; echo " ok"
