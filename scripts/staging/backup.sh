#!/usr/bin/env bash
# Maintenance backup for a single staging stack; no externally connected writers.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
backup_root=${1:?Usage: scripts/staging/backup.sh /absolute/private/backup-directory}
[[ "$backup_root" = /* ]] || { echo 'Use an absolute backup directory.' >&2; exit 1; }
backup_dir="$backup_root/$(date -u +%Y%m%dT%H%M%SZ)-$$"
mkdir -p "$backup_dir"
compose=("${BACKUP_COMPOSE_SCRIPT:-./scripts/staging/compose.sh}")
"${compose[@]}" config --quiet
if ! "${compose[@]}" ps --status running --services | grep -qx api; then
  echo "API must be running before a maintenance backup." >&2
  exit 1
fi
# Keep API stopped across both snapshots to keep CV bytes and DB metadata consistent.
restart_api() { "${compose[@]}" start api >&2; }
trap restart_api EXIT
"${compose[@]}" stop api >&2
"${compose[@]}" exec -T postgres sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup_dir/database.dump"
"${compose[@]}" run --rm --no-deps --entrypoint tar api -C /app/.data/cvs -cf - . > "$backup_dir/cvs.tar"
"${compose[@]}" images --format json > "$backup_dir/images.json"
git rev-parse HEAD > "$backup_dir/revision.txt"
(cd "$backup_dir" && sha256sum database.dump cvs.tar images.json revision.txt > SHA256SUMS)
# Completion marker is written only after every snapshot and checksum succeeds.
printf 'Complete paired staging backup\n' > "$backup_dir/COMPLETE"
printf 'Backup completed: %s\n' "$backup_dir"
