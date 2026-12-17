#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export BACKUP_COMPOSE_SCRIPT=./scripts/demo/compose.sh
exec ./scripts/staging/backup.sh "$@"
