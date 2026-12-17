#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 - <<'PY'
import os
import secrets
from pathlib import Path
path = Path(os.environ.get('DEMO_ENV_FILE', '.env.demo'))
if path.exists():
    print(f'Keeping existing demo configuration: {path}')
else:
    template = Path('.env.demo.example').read_text()
    for name in ('POSTGRES_PASSWORD', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'):
        template = template.replace(name + '=\n', name + '=' + secrets.token_hex(32) + '\n')
    descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(descriptor, 'w') as stream:
        stream.write(template)
    print(f'Created private demo configuration: {path}')
PY
