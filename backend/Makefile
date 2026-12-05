-include ../.env
export

COMPOSE = docker compose -f ../deployments/docker-compose.yml --env-file ../.env

.PHONY: db-up db-down migrate-up migrate-down sqlc run test

db-up:
	$(COMPOSE) up -d --wait postgres

db-down:
	$(COMPOSE) down

migrate-up:
	migrate -path db/migrations -database "$(DATABASE_URL)" up

migrate-down:
	migrate -path db/migrations -database "$(DATABASE_URL)" down 1

sqlc:
	sqlc generate

run:
	go run ./cmd/api

test:
	go test ./...