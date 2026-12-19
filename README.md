# Arenda Hub

[English](README.md) · [Русский](README.ru.md) · [Қазақша](README.kz.md)

![Arenda Hub 2027](docs/images/arenda-hub-2027.png)

Arenda Hub is a student rental marketplace in Kazakhstan. Find a laptop for a presentation or skis for the weekend, compare daily rates in tenge and check the deposit before contacting the owner.
## Explore the demo

- **Rentals.** Filter by city and category, open a listing, check the pickup map and save similar items. Browse Bella Donna, Pascal, Shredder.kz and AlmatyGo alongside other platforms.
- **Student jobs.** Explore internships and part-time work under rEvent, hh.kz, Kaspi Job, Halyk Jumys and Enbek.kz.
- **Jarvis.** Try “Find a laptop in Almaty under 10,000 ₸ a day.” Switch between English, Russian and Kazakh in the menu.

> Listings and jobs are fictional. Bookings, payments, chats, calls and Payda Club points are simulated. No money changes hands.

## Technology

| Layer | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide |
| Backend | Go 1.26, pgx, JWT, bcrypt |
| Database | PostgreSQL, golang-migrate, Docker Compose |
| Jarvis | Python 3.11, OpenJarvis, MLX, Qwen2.5 |
| Optional services | Redis, MinIO |

## Run locally on macOS or Linux

Start Docker with Compose v2. Install Go 1.26, Node.js 22.12+ with npm and Python 3.11. Start each terminal in the folder containing this README. **Already set up? Skip to step 2.**

### 1. First setup only

For a new installation, generate local credentials. This command refuses to overwrite an existing `.env`. Keep that file out of Git.

```bash
python3 - <<'PY'
from pathlib import Path
from secrets import token_hex
values = {key: token_hex(24) for key in (
    "JWT_SECRET", "POSTGRES_PASSWORD", "REDIS_PASSWORD", "S3_ACCESS_KEY", "S3_SECRET_KEY"
)}
values["DATABASE_URL"] = f"postgres://arenda:{values['POSTGRES_PASSWORD']}@127.0.0.1:55432/arenda?sslmode=disable"
with Path(".env").open("x") as out:
    for line in Path(".env.example").read_text().splitlines():
        key = line.partition("=")[0]
        print(f"{key}={values[key]}" if key in values else line, file=out)
PY
```

On a **fresh database**, apply migrations, load the five demo datasets and install frontend dependencies. For an existing database, check the [migration guide](docs/database/migration-guide.md) first.

```bash
(
  set -e
  dc() { docker compose --env-file .env -f deployments/docker-compose.yml "$@"; }
  dc up -d --wait postgres
  dc run --rm migrate up
  for seed in demo holiday partners showcase collections; do
    dc exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < "backend/db/seeds/$seed.sql"
  done
  cd frontend
  npm ci
)
```

### 2. Start after each restart

Open three terminals and leave them running. Start the API first.

**1 · PostgreSQL + Go API**

```bash
docker compose --env-file .env -f deployments/docker-compose.yml up -d --wait postgres
set -a
source .env
set +a
cd backend
HTTP_ADDR=127.0.0.1:8087 go run ./cmd/api
```

**2 · Jarvis**

```bash
python3 jarvis/server.py
```

**3 · Frontend**

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Open [Arenda Hub](http://127.0.0.1:5187). If the catalog is empty, check [API health](http://127.0.0.1:8087/healthz) and the seed output. To stop, press Ctrl+C in each terminal, then run this from the project root.

```bash
docker compose --env-file .env -f deployments/docker-compose.yml stop postgres
```

### Optional local AI

The basic server supports keyword search without a key. On Apple Silicon, run `sh jarvis/setup-local.sh` once, then replace the second terminal command with `jarvis/.venv/bin/python jarvis/server.py` for OpenJarvis. If set, `OPENAI_API_KEY` takes priority and sends the question and public catalog to the configured provider. Keep keys on the server, never in `VITE_*`.

## Contributors

Selected contributions from Git history. The last row covers a separate branch.

| Contributor | Work | Commit |
| --- | --- | --- |
| abzal / abzalsag | Go API, frontend integration, demo catalog and Jarvis | `554cfd6`, `6c79be8`, `06d7abe` |
| Sagyndyk Albina / sagyndykqyzy | Database migrations, Docker setup and MinIO initialization | `88f532a`, `edab229` |
| Shugyla Doltay | Reusable rental, profile, notification and assistant components | `2c1b8de` |
| Alua Doltay | Merged the secondary frontend in PR #5 | `d6f0ad9` |
| Alimbay Azhar | Frontend improvements and API layer on `feature/frontend01` | `bd9c8ae` |

## Technical guides

[ERD](docs/database/er-diagram.md) · [SQL](docs/database/schema.md) · [Migrations](docs/database/migration-guide.md) · [DataGrip](docs/database/datagrip-setup.md) · [Docker / PowerShell](docs/architecture/infrastructure.md)

Equipment photos come from the Fibonacci project. Check usage rights before publishing.
