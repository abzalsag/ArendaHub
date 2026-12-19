# Arenda Hub database and infrastructure

Local infrastructure for a student-to-student rental marketplace. Prerequisites are Docker with a running Linux engine and Docker Compose. Run the commands from this directory in PowerShell 7.

```powershell
Copy-Item .env.example .env
notepad .env
```

Set POSTGRES_PASSWORD, REDIS_PASSWORD, S3_ACCESS_KEY, and S3_SECRET_KEY to local values. Use random ASCII letters and digits for machine-generated credentials, with at least three characters for the MinIO access key and eight for its secret. Keep the generated file local. PostgreSQL defaults to localhost port 55432. Choose different ports in .env when the defaults are occupied. Set DATABASE_URL and a JWT_SECRET of at least 32 characters when running the Go API. For an existing database, check its migration provenance before running up.

```powershell
docker compose --env-file .env -f deployments/docker-compose.yml up -d --wait postgres redis minio
docker compose --env-file .env -f deployments/docker-compose.yml run --rm minio-init
docker compose --env-file .env -f deployments/docker-compose.yml run --rm migrate up
docker compose --env-file .env -f deployments/docker-compose.yml ps
```

- [ER diagram](docs/database/er-diagram.md)
- [Schema and booking rules](docs/database/schema.md)
- [Migrations and database verification](docs/database/migration-guide.md)
- [Backend connections and infrastructure verification](docs/architecture/infrastructure.md)
- [DataGrip setup](docs/database/datagrip-setup.md)

## Arenda Hub demo + Jarvis

From the repository root, with local .env configured and migrations 1–3 applied:

```sh
docker compose --env-file .env -f deployments/docker-compose.yml up -d --wait postgres
set -a
source .env
set +a
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/db/seeds/demo.sql -f backend/db/seeds/holiday.sql -f backend/db/seeds/partners.sql -f backend/db/seeds/showcase.sql -f backend/db/seeds/collections.sql
(cd backend && HTTP_ADDR=127.0.0.1:8087 go run ./cmd/api) &
jarvis/.venv/bin/python jarvis/server.py &
(cd frontend && npm run dev)
```

The seed is repeatable. Demo owners have disabled passwords. Bookings are local UI previews.
All store listings and job offers are fictional. Store data comes from partners.sql. Student jobs are local fixtures in Marketplace.tsx. Chats are per-profile local simulations. Calls and maps do not connect to real services.
Equipment photos are from the local Fibonacci project. Check reuse rights before publishing.

On Apple Silicon with Python 3.11, run `sh jarvis/setup-local.sh` once before the first launch. OpenJarvis OrchestratorAgent handles local Jarvis chat with the last six messages from the current session. Rental keywords trigger the read-only search_rentals tool. SimpleAgent ranks up to six catalog candidates using local MLX Qwen2.5-0.5B-Instruct. The first request loads the model. Local search remains available with `python3 jarvis/server.py` if dependencies or weights are missing. A configured OpenAI key takes priority. Set OPENAI_API_KEY in the server environment before starting Python for Chat Completions. Optional OPENAI_MODEL (default gpt-4o-mini), OPENAI_BASE_URL (default https://api.openai.com/v1). Never use a VITE_ prefix for keys. Only use trusted endpoints.
Each request sends the current question and up to 150 public items to the configured provider. Without a key or on provider failure, Jarvis ranks items locally. Keep this unauthenticated development service and Vite on loopback.
