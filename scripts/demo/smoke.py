#!/usr/bin/env python3
"""Read-only host-routing verification without modifying system DNS/hosts."""
import argparse
import http.client
import json

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8088)
args = parser.parse_args()
if not 1 <= args.port <= 65535:
    parser.error('Port must be between 1 and 65535')
checks = [
    ('careermatch.test', '/', 200),
    ('careermatch.test', '/sign-in', 200),
    ('careermatch.test', '/sign-in.html?workspace=student', 301),
    ('careermatch.test', '/docs-json', 200),
    ('careermatch.test', '/api/v1/health', 200),
    ('careermatch.test', '/api/v1/students/me/cvs', 401),
    ('mail.careermatch.test', '/api/v1/messages', 200),
    ('ai.careermatch.test', '/health', 200),
    ('ai.careermatch.test', '/openapi.json', 200),
    ('unknown.test', '/', 404),
]
for host, path, expected in checks:
    connection = http.client.HTTPConnection('127.0.0.1', args.port, timeout=15)
    try:
        connection.request('GET', path, headers={'Host': f'{host}:{args.port}'})
        response = connection.getresponse()
        data = response.read()
        if response.status != expected:
            raise SystemExit(f'FAIL {host}{path}: {response.status}, expected {expected}')
        if expected == 301 and response.getheader('Location') != '/sign-in?workspace=student':
            raise SystemExit('FAIL: legacy sign-in redirect lost its route/query')
        if path == '/api/v1/students/me/cvs':
            if response.getheader('Cache-Control') != 'no-store' or json.loads(data).get('code') != 'AUTHENTICATION_REQUIRED':
                raise SystemExit('FAIL: unsafe anonymous CV response')
        if path.endswith('/health') and json.loads(data).get('status') != 'ok':
            raise SystemExit('FAIL: unhealthy service')
        print(f'PASS {host}{path}: {response.status}')
    finally:
        connection.close()
print('PASS: local host routing; browser DNS/hosts mapping is a separate setup step')
