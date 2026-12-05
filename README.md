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
