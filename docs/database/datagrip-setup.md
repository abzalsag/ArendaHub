# Connect DataGrip to the development database

## Start PostgreSQL

Open Docker Desktop and wait for the Linux engine. From the repository root in PowerShell 7, prepare the local environment if it does not already exist.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
docker --context desktop-linux info --format '{{.ServerVersion}}'
docker compose --env-file .env -f deployments/docker-compose.yml up -d --wait postgres
docker compose --env-file .env -f deployments/docker-compose.yml run --rm migrate up
docker compose --env-file .env -f deployments/docker-compose.yml run --rm migrate version
```

Fill in the required credentials in the local file before running Compose. Preserve the credentials for existing volumes. If your previous Arenda Hub stack used host port 5433, keep it by setting POSTGRES_PORT=5433.

## Create and test the data source

In DataGrip choose **File → New → Data Source → PostgreSQL**. Download missing driver files if prompted. Under **General**, choose **User & Password** and fill in the separate fields.

| Field | Value |
|---|---|
| Host | 127.0.0.1 |
| Port | POSTGRES_PORT from .env, default 5432 |
| Database | POSTGRES_DB from .env |
| User | POSTGRES_USER from .env |
| Password | POSTGRES_PASSWORD from .env |
| SSL | Disable for this localhost development connection |

Choose **Test Connection**, then **OK** once successful. Enable the **public** schema for introspection. Expand **public → Tables** in Database Explorer and refresh after a migration. Expect users, categories, listings, listing_images, rentals, reviews, and notifications. The migration tool also maintains schema_migrations.

Expand a table's **Keys** and **Foreign Keys** nodes to inspect its relationships. Right-click the public schema and choose **Diagrams → Show Diagram** for a database diagram. Enable the bundled Diagrams plugin if that menu is missing.

## Run read-only checks

Open a query console for the new data source. Select a statement and execute it. Apply schema changes through the [versioned migration workflow](migration-guide.md).

```sql
SELECT current_database(), current_user;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

SELECT table_name, constraint_name, constraint_type
FROM information_schema.table_constraints
WHERE table_schema = 'public'
  AND constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY')
ORDER BY table_name, constraint_type;

SELECT version, dirty FROM public.schema_migrations;

SELECT id, title, status, daily_rate_kzt
FROM public.listings
ORDER BY created_at DESC
LIMIT 20;
```

After the initial migration, the migration query should return version 1 and dirty false.

## Troubleshoot

- Connection refused. Check Docker Engine, run `docker compose --env-file .env -f deployments/docker-compose.yml ps`, and confirm the host port matches .env.
- Another PostgreSQL server occupies 5432. Set POSTGRES_PORT to an unused local port, rerun Compose, and update DataGrip.
- Password authentication failed. Compare the data source fields with the credentials used to initialize the volume. Changing .env does not rotate a stored PostgreSQL password.
- Tables are missing. Check the selected database and public schema, check migration status, then refresh introspection.
- For Redis, MinIO, and persistence checks, follow the [local infrastructure verification](../architecture/infrastructure.md).

[JetBrains PostgreSQL connection guide](https://www.jetbrains.com/help/datagrip/postgresql.html) · [JetBrains database diagram guide](https://www.jetbrains.com/help/datagrip/creating-diagrams.html)
