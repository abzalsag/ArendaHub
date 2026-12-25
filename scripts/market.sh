#!/usr/bin/env bash
# Run only against a configured local Arenda Hub development database.
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then echo "Сначала создайте .env по инструкции README.md"; exit 1; fi
set -a
source ./.env
set +a
dc() { docker compose --env-file .env -f deployments/docker-compose.yml -f deployments/extended.yml "$@"; }
case "${1:-base}" in
  base|full|logs) ;;
  *) echo 'bash scripts/market.sh [base|full|logs]'; exit 1 ;;
esac
if [ "${1:-}" = logs ]; then
  : "${GRAYLOG_PASSWORD_SECRET:?Добавьте секрет Graylog в .env}"
  : "${GRAYLOG_ROOT_PASSWORD_SHA2:?Добавьте хеш пароля Graylog в .env}"
  dc up -d graylog
  export HUB_GRAYLOG=1
fi
if [ "${HUB_MAILPIT:-0}" = 1 ]; then
  dc up -d mailpit
fi
dc up -d --wait postgres redis minio
dc run --rm -T minio-init
dc run --rm -T migrate up
export HUB_MINIO=1 HUB_GRPC=1 HUB_REDIS=1
if [ "${1:-base}" != base ]; then
  dc up -d kafka cassandra elastic prometheus
  export HUB_KAFKA=1 HUB_CASSANDRA=1 HUB_ELASTIC=1
fi
cd backend
export HTTP_ADDR=127.0.0.1:8087
exec go run ./cmd/api
