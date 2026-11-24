#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
staging_env_file=${STAGING_ENV_FILE:-.env.staging}
if [[ ! -f "$staging_env_file" ]]; then
  echo 'Missing staging env file. Copy .env.staging.example and fill required values.' >&2
  exit 1
fi
exec docker compose --env-file "$staging_env_file" -f docker-compose.yml -f docker-compose.staging.yml "$@"
