# Local infrastructure

| Service | Host Go process | Go process on the Compose network |
|---|---|---|
| PostgreSQL | 127.0.0.1:POSTGRES_PORT | postgres:5432 |
| Redis | 127.0.0.1:REDIS_PORT | redis:6379 |
| MinIO S3 | http://127.0.0.1:MINIO_API_PORT | http://minio:9000 |
| MinIO console | http://127.0.0.1:MINIO_CONSOLE_PORT | minio:9001 |

All three services use named volumes and a dedicated Compose network. Published ports bind to loopback. PostgreSQL checks readiness with pg_isready, Redis checks an authenticated PING, and MinIO checks its readiness endpoint. MinIO initialization creates the development bucket idempotently. The migration and bucket initialization containers are one-shot tools.

## Go integration

- Build the PostgreSQL DSN from the host and port above and POSTGRES_DB, POSTGRES_USER, and POSTGRES_PASSWORD. Use sslmode=disable for this local stack. Keep schema migrations in backend/db/migrations and map UUIDs, TIMESTAMPTZ, and bigint prices deliberately in sqlc and Go. Use migration versions 000001 and 000002 as the backend contract.
- Configure Redis with the endpoint above, REDIS_PASSWORD, and database 0. Use it for cache and other transient application state. PostgreSQL owns rental availability.
- Set the S3 client endpoint above, S3_BUCKET, S3_REGION, S3_ACCESS_KEY, and S3_SECRET_KEY. Use path-style addressing, a private bucket, and persist only the object key in PostgreSQL. Generate presigned URLs against an endpoint the browser can resolve. The development credentials also administer this MinIO instance.
- Credentials on an initialized PostgreSQL volume are persisted. Updating the local environment file alone does not change the password in PostgreSQL. Inspect service logs for port conflicts, failed readiness probes, and initialization errors. Keep the local volumes when stopping the project. Back up PostgreSQL and important objects separately.

## Local verification commands

Run from the project root after editing .env and running the [startup commands](../../README.md). Use a fresh development project and unused loopback ports for the persistence checks.

```powershell
function dc { docker compose --env-file .env -f deployments/docker-compose.yml @args }
dc config --quiet
dc pull postgres redis minio minio-init migrate
dc ps
dc exec -T postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT current_database()"'
dc exec -T redis sh -ec 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli ping'
Invoke-WebRequest http://127.0.0.1:9000/minio/health/ready
```

Substitute the configured MinIO API port if it differs from 9000. Run the [database migration and constraint tests](../database/migration-guide.md) against a disposable database.

To verify PostgreSQL and Redis persistence in a disposable development stack, record the migration version and set a temporary Redis key before restart. The version and marker should remain available afterward.

```powershell
$marker = 'verify-' + [Guid]::NewGuid().ToString('N')
dc run --rm migrate version
dc exec -T -e "MARKER=$marker" redis sh -ec 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli SET "$MARKER" persisted EX 3600'
dc restart postgres redis
dc up -d --wait postgres redis
dc run --rm migrate version
dc exec -T -e "MARKER=$marker" redis sh -ec 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli GET "$MARKER"'
```

## MinIO bucket initialization

The server uses the team's existing `pgsty/minio:RELEASE.2026-08-04T00-00-00Z` image. The one-shot initializer uses `pgsty/mc:RELEASE.2026-11-12T00-00-00Z`. It waits for MinIO readiness and creates the configured bucket with `mc mb --ignore-existing`. Re-running the initializer preserves the existing bucket policy and objects. Newly created buckets are private by default.

With the `dc` PowerShell function above, pull and run the initializer against the healthy service.

```powershell
dc pull minio-init
dc run --rm minio-init
```

To exercise new bucket creation and an object round trip, use a uniquely named temporary bucket. If validating restart behavior, restart MinIO in a disposable development stack.

```powershell
$testBucket = 'arenda-verify-' + [Guid]::NewGuid().ToString('N')
dc run --rm -e "S3_BUCKET=$testBucket" minio-init
dc run --rm -e "S3_BUCKET=$testBucket" minio-init
dc run --rm -e "S3_BUCKET=$testBucket" --entrypoint /bin/sh minio-init -ec 'mc alias set arenda http://minio:9000 "$S3_ACCESS_KEY" "$S3_SECRET_KEY" >/dev/null; printf persisted | mc pipe "arenda/$S3_BUCKET/probe"; test "$(mc cat "arenda/$S3_BUCKET/probe")" = persisted'
dc restart minio
dc up -d --wait minio
dc run --rm -e "S3_BUCKET=$testBucket" --entrypoint /bin/sh minio-init -ec 'mc alias set arenda http://minio:9000 "$S3_ACCESS_KEY" "$S3_SECRET_KEY" >/dev/null; test "$(mc cat "arenda/$S3_BUCKET/probe")" = persisted; mc rm "arenda/$S3_BUCKET/probe"; mc rb "arenda/$S3_BUCKET"'
```

The team deployment keeps PostgreSQL 16 and the existing pgdata volume key. The published PostgreSQL port defaults to 55432, matching the backend branch. Use POSTGRES_PORT to override it and keep the credentials already configured in the database. The Compose migration helper and the backend Makefile target the same migration directory. To use the Makefile, set DATABASE_URL in the local environment file to the corresponding PostgreSQL DSN.
