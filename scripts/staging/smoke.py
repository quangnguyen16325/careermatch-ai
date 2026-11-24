#!/usr/bin/env python3
"""Read-only public staging checks. No secrets or test records are created."""
import argparse
import json
import urllib.error
import urllib.request
from urllib.parse import urlparse

parser = argparse.ArgumentParser()
parser.add_argument('origin', help='https://staging.example.com')
args = parser.parse_args()
parsed = urlparse(args.origin)
if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ('', '/'):
    parser.error('Provide an HTTPS origin without credentials, path, query or fragment')
origin = args.origin.rstrip('/')
for path, expected in [('/api/v1/health', 200), ('/sign-in.html', 200), ('/employer.html', 200), ('/admin.html', 200), ('/api/v1/students/me/profile', 401), ('/api/v1/students/me/cvs', 401)]:
    try:
        with urllib.request.urlopen(origin + path, timeout=15) as response:
            status, headers = response.status, response.headers
            if urlparse(response.url).scheme != 'https':
                raise SystemExit('FAIL: request downgraded to HTTP')
            payload = response.read(1024 * 1024)
    except urllib.error.HTTPError as error:
        status, headers, payload = error.code, error.headers, error.read(1024 * 1024)
    if status != expected:
        raise SystemExit(f'FAIL {path}: expected {expected}, received {status}')
    if expected == 401:
        if headers.get('Cache-Control') != 'no-store' or json.loads(payload).get('code') != 'AUTHENTICATION_REQUIRED':
            raise SystemExit(f'FAIL {path}: unsafe authentication response')
    print(f'PASS {path}: {status}')
print('PASS: public HTTPS smoke only; authenticated workflows and recovery still require verification')
