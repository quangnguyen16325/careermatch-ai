import json
import os
import tempfile
from pathlib import Path


def save(path, report):
    path.parent.mkdir(parents=True, exist_ok=True)
    # Replace stale success only with a complete report; temp file is owner-only.
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as stream:
        tmp = Path(stream.name)
        try:
            json.dump(report, stream, indent=2)
            stream.write("\n")
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)
