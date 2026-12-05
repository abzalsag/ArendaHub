# Migrations and database verification

Versions 000001 and 000002 create users, categories, and listings. Version 000003 adds listing images, rentals, reviews, and notifications. The canonical migration directory is backend/db/migrations. Add the next sequential version as matching up and down files. Keep applied versions immutable. The Compose migrate tool mounts the directory read-only.

From the project root after configuring .env and starting PostgreSQL, run these PowerShell commands.

```powershell
function dc { docker compose --env-file .env -f deployments/docker-compose.yml @args }
dc run --rm migrate up
dc run --rm migrate version
dc exec -T postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt" -c "\di"'
Get-Content -Raw scripts/verify-database.sql | dc exec -T postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Before applying migrations to an existing development database, verify it was created with the canonical backend history. Both the old standalone feature schema and the canonical users-only migration used version 1. If the old feature schema was applied or its provenance is unclear, preserve the volume and stop for a reviewed migration plan.

The SQL fixture rolls back its data. It checks overlap rejection, adjacent reservations, self-rental, review eligibility and uniqueness, historical pricing, and deletion protection.

To check rollback, create a randomly named disposable database on the development instance. Stop if creating it fails. Run only the following explicit rollback on that disposable database. Check each exit code and confirm only users, categories, listings, and schema_migrations remain after down. The btree_gist extension is retained because it may be shared.

```powershell
$testDb = 'arenda_verify_' + [Guid]::NewGuid().ToString('N')
dc exec -T -e "VERIFY_DB=$testDb" postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec createdb -h 127.0.0.1 -U "$POSTGRES_USER" "$VERIFY_DB"'
if ($LASTEXITCODE -ne 0) { throw 'Disposable database creation failed' }
dc run --rm -e "POSTGRES_DB=$testDb" migrate up
if ($LASTEXITCODE -ne 0) { throw 'Initial migration failed' }
dc run --rm -e "POSTGRES_DB=$testDb" migrate down 1
if ($LASTEXITCODE -ne 0) { throw 'Rollback failed' }
dc exec -T -e "VERIFY_DB=$testDb" postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$VERIFY_DB" -c "\dt"'
dc run --rm -e "POSTGRES_DB=$testDb" migrate up
if ($LASTEXITCODE -ne 0) { throw 'Reapply failed' }
Get-Content -Raw scripts/verify-database.sql | dc exec -T -e "VERIFY_DB=$testDb" postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$VERIFY_DB"'
```

For a concurrent check in that same disposable database, stage two overlapping pending rentals on one listing. In separate SQL sessions, begin transactions and confirm each rental. Commit the first transaction while the second is waiting. The second update should fail with SQLSTATE 23P01. Roll back the second transaction. Inspect the two statuses from a new transaction.

Use pg_dump before changes to a development database containing data you want to keep. Restore backups into a new database to rehearse recovery. Inspect failed migrations before changing version metadata.

## Deployment gate for existing databases

This source merge was validated using isolated PostgreSQL databases. The provenance of existing persistent databases was not established. Deployment to those databases is blocked until the database owner confirms the canonical migration history and inspects the catalog. A clean version 1 in schema_migrations is ambiguous. The canonical version 1 creates users only. The superseded feature version 1 creates seven tables, including UUID categories and listings with daily_rate_kzt. Canonical version 2 has SMALLINT category IDs and listings.price_per_day.

Inspect the catalog in a read-only transaction and compare against the original deployment records. If the superseded schema or an unknown shape is present, retain the volume and coordinate an approved data migration before running migrate up. The source merge does not change any deployed database.
