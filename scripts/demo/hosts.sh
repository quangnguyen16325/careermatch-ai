#!/usr/bin/env bash
# Run manually with sudo on the machine running the browser, once.
set -euo pipefail
if [[ $EUID -ne 0 ]]; then
  echo 'Run once on your browser machine: sudo bash scripts/demo/hosts.sh' >&2
  exit 1
fi
python3 - <<'PY'
from pathlib import Path
hosts = Path('/etc/hosts')
names = {'careermatch.test', 'mail.careermatch.test', 'ai.careermatch.test'}
found = set()
for raw in hosts.read_text().splitlines():
    parts = raw.split('#', 1)[0].split()
    if len(parts) < 2:
        continue
    matching = names.intersection(parts[1:])
    if matching and parts[0] != '127.0.0.1':
        raise SystemExit('An existing demo hostname points elsewhere. Review /etc/hosts manually; no changes made.')
    found.update(matching)
missing = names - found
if missing:
    with hosts.open('a') as stream:
        stream.write('\n127.0.0.1 ' + ' '.join(sorted(missing)) + ' # CareerMatch local demo\n')
print('Demo hostnames map to 127.0.0.1; existing entries preserved.')
PY
