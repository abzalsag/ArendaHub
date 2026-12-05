# Migrations and database verification

Version 000001 creates the seven marketplace tables. The canonical migration directory is backend/db/migrations. Add the next sequential version as matching up and down files. Keep applied versions immutable. The Compose migrate tool mounts the directory read-only.

From the project root after configuring .env and starting PostgreSQL, run these PowerShell commands.

```powershell
function dc { docker compose --env-file .env -f deployments/docker-compose.yml @args }
dc run --rm migrate up
dc run --rm migrate version
dc exec -T postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt" -c "\di"'
Get-Content -Raw scripts/verify-database.sql | dc exec -T postgres sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

The SQL fixture rolls back its data. It checks overlap rejection, adjacent reservations, self-rental, review eligibility and uniqueness, historical pricing, and deletion protection.

To check rollback, create a randomly named disposable database on the development instance. Stop if creating it fails. Run only the following explicit rollback on that disposable database. Check each exit code and inspect the empty table list after down. The btree_gist extension is retained because it may be shared.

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
