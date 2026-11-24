#!/usr/bin/env python3
"""Bounded local HTTP measurements. Never record credentials or response bodies."""
import argparse
import http.client
import hashlib
import json
import math
import os
import platform
import statistics
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default='http://careermatch.test:8088')
    parser.add_argument('--connect-loopback', action='store_true', help='Connect to 127.0.0.1 using the configured Host header; does not test OS DNS')
    parser.add_argument('--samples', type=int, default=20)
    parser.add_argument('--warmup', type=int, default=2)
    parser.add_argument('--with-demo-student', action='store_true', help='Login only the documented synthetic Student and revoke the test session afterward')
    parser.add_argument('--output', default='artifacts/local-nfr-results.json')
    args = parser.parse_args()
    origin = urlsplit(args.origin)
    if origin.scheme != 'http' or origin.hostname not in ('careermatch.test', 'localhost', '127.0.0.1') or origin.username or origin.password or origin.path not in ('', '/') or origin.query or origin.fragment:
        parser.error('Use a local HTTP origin without credentials/path/query/fragment')
    if not 5 <= args.samples <= 100 or not 0 <= args.warmup <= 10:
        parser.error('Use 5-100 sequential samples and 0-10 warmup requests')
    try:
        port = origin.port or 80
    except ValueError:
        parser.error('Invalid port')
    root = Path(__file__).resolve().parents[2]
    targets = json.loads((root / 'docs/requirements/local-nfr-targets.json').read_text())
    token = None
    refresh_cookie = None
    results = []

    def request(path, method='GET', payload=None, authenticated=False, cookie=None):
        connection = http.client.HTTPConnection('127.0.0.1' if args.connect_loopback else origin.hostname, port, timeout=10)
        headers = {'Host': origin.netloc}
        if authenticated:
            headers['Authorization'] = 'Bearer ' + token
        if payload is not None:
            headers['Content-Type'] = 'application/json'
        if method == 'POST':
            headers['Origin'] = args.origin.rstrip('/')
        if cookie:
            headers['Cookie'] = cookie
        start = time.perf_counter()
        try:
            connection.request(method, path, body=json.dumps(payload) if payload is not None else None, headers=headers)
            response = connection.getresponse()
            data = response.read(2 * 1024 * 1024 + 1)
            if len(data) > 2 * 1024 * 1024:
                raise ValueError('Response exceeds measurement size bound')
            return response.status, response.headers, data, (time.perf_counter() - start) * 1000
        finally:
            connection.close()

    try:
        if args.with_demo_student:
            status, headers, body, _ = request('/api/v1/auth/login', 'POST', {'email': 'student.alex@careermatch.local', 'password': 'Password123!'})
            if status != 200:
                raise ValueError('Synthetic Student login failed; seed the isolated demo first')
            refresh_cookie = (headers.get('Set-Cookie') or '').split(';', 1)[0]
            token = json.loads(body).get('accessToken')
            if not token or not refresh_cookie.startswith('careermatch_refresh='):
                raise ValueError('Synthetic session was not established')
        for scenario in targets['scenarios']:
            if scenario.get('authenticated') and not token:
                continue
            durations = []
            failures = 0
            for index in range(args.warmup + args.samples):
                status, headers, _body, elapsed = request(scenario['path'], authenticated=bool(scenario.get('authenticated')))
                valid = status == scenario['status']
                if scenario['path'].startswith('/api/v1/students/me/'):
                    valid = valid and headers.get('Cache-Control') == 'no-store'
                if index >= args.warmup:
                    durations.append(elapsed)
                    failures += int(not valid)
            ordered = sorted(durations)
            p95 = ordered[math.ceil(0.95 * len(ordered)) - 1]
            passed = failures == 0 and p95 <= scenario['p95Ms']
            results.append({'id': scenario['id'], 'name': scenario['name'], 'samples': len(durations), 'expectedStatus': scenario['status'], 'failedResponses': failures, 'minMs': round(min(durations), 2), 'medianMs': round(statistics.median(durations), 2), 'p95Ms': round(p95, 2), 'maxMs': round(max(durations), 2), 'targetP95Ms': scenario['p95Ms'], 'passed': passed})
            print(f"{'PASS' if passed else 'FAIL'} {scenario['id']}: p95 {p95:.2f} ms, target {scenario['p95Ms']} ms, invalid responses {failures}")
    finally:
        if refresh_cookie:
            status, _, _, _ = request('/api/v1/auth/logout', 'POST', cookie=refresh_cookie)
            if status != 204:
                raise ValueError('Test session cleanup failed')
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
    dirty = bool(subprocess.check_output(['git', 'status', '--porcelain', '--untracked-files=no'], cwd=root, text=True).strip())
    report = {'task': 'CM-035', 'executedAt': datetime.now(timezone.utc).isoformat(), 'revision': revision, 'trackedWorkingTreeDirty': dirty, 'scriptSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'targetsSha256': hashlib.sha256((root / 'docs/requirements/local-nfr-targets.json').read_bytes()).hexdigest(), 'skippedScenarios': [item['id'] for item in targets['scenarios'] if item.get('authenticated') and not token], 'environment': {'platform': platform.platform(), 'logicalCpus': os.cpu_count(), 'requestMode': 'sequential-new-connection', 'routing': 'loopback-with-Host-header' if args.connect_loopback else 'OS-DNS', 'samplesPerScenario': args.samples, 'warmupPerScenario': args.warmup}, 'scope': targets['scope'], 'results': results, 'passed': all(item['passed'] for item in results)}
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2) + '\n')
    print(f'Redacted evidence saved: {output}')
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, http.client.HTTPException):
        print('FAIL: local measurement could not complete; check demo readiness/configuration. No credentials or response payloads are logged.', file=sys.stderr)
        sys.exit(1)
