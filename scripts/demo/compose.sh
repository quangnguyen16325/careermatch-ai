#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
demo_env_file=${DEMO_ENV_FILE:-.env.demo}
if [[ ! -f "$demo_env_file" ]]; then
  echo 'Run scripts/demo/init.sh first.' >&2
  exit 1
fi
exec docker compose --env-file "$demo_env_file" -f docker-compose.yml -f docker-compose.demo.yml "$@"
