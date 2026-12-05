#!/bin/sh
set -eu

mc alias set arenda http://minio:9000 "$S3_ACCESS_KEY" "$S3_SECRET_KEY" >/dev/null
mc mb --ignore-existing "arenda/$S3_BUCKET"
