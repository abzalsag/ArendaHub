#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
command -v cloudflared >/dev/null || { echo "Install cloudflared with brew install cloudflared"; exit 1; }
(cd frontend && npm run build)
cd backend
exec go run ./cmd/share
