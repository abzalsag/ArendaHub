#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
python3 - "$@" <<'PY'
import re, sys, secrets
if len(sys.argv)!=2 or not re.fullmatch(r'(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}',sys.argv[1]):
    sys.exit("Usage: sh scripts/init-production.sh your.domain")
with open(".env.production","x") as output:
    print("DOMAIN="+sys.argv[1],file=output)
    print("POSTGRES_USER=arenda\nPOSTGRES_DB=arenda\nS3_BUCKET=arenda-listings\nHUB_ADMIN_IDS=",file=output)
    for key in ("JWT_SECRET","POSTGRES_PASSWORD","REDIS_PASSWORD","S3_SECRET_KEY","S3_ACCESS_KEY"):
        print(key+"="+secrets.token_hex(16 if key=="S3_ACCESS_KEY" else 32),file=output)
PY
