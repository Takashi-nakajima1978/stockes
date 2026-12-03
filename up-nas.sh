#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
NAS_BACKUP_HOST_PATH=${NAS_BACKUP_HOST_PATH:-/mnt/nasne-share2}
export NAS_BACKUP_HOST_PATH

exec docker compose "$@" \
  -f "$SCRIPT_DIR/docker-compose.yml" \
  -f "$SCRIPT_DIR/docker-compose.nas.yml" \
  up -d --build
