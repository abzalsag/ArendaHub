#!/bin/sh
set -eu

# Keep the generated connection URI unambiguous.
for value in "$POSTGRES_USER" "$POSTGRES_PASSWORD" "$POSTGRES_DB"; do
    case "$value" in
        ''|*[!A-Za-z0-9_-]*)
            echo 'PostgreSQL local credentials and database name must use ASCII letters, digits, underscore, or hyphen.' >&2
            exit 2
            ;;
    esac
done

exec migrate -path /migrations \
    -database "postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@postgres:5432/$POSTGRES_DB?sslmode=disable" "$@"
