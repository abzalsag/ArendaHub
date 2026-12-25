#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "${1:-check}" in
  check) set -- config --quiet ;;
  up) set -- up -d --build --wait ;;
  status) set -- ps ;;
  logs) set -- logs --tail=100 ;;
  *) echo 'Usage: sh scripts/production.sh [check|up|status|logs]' >&2; exit 2 ;;
esac
exec docker compose -p arendahub-production --env-file .env.production -f deployments/docker-compose.yml -f deployments/production.yml "$@"
