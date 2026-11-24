"""Exercise measurement failure semantics using a local HTTP server, not real users."""
import json
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class MeasurementFailureTests(unittest.TestCase):
    def run_measurement(self, allow_private=False):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                private = self.path.startswith('/api/v1/students/me/cvs')
                self.send_response(200 if not private or allow_private else 401)
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                self.wfile.write(b'{"notForArtifacts":"synthetic-secret-body"}')

            def log_message(self, *_args):
                pass

        server = HTTPServer(('127.0.0.1', 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as directory:
                output = Path(directory) / 'result.json'
                result = subprocess.run([sys.executable, str(ROOT / 'scripts/demo/measure-nfr.py'), '--origin', f'http://127.0.0.1:{server.server_port}', '--samples', '5', '--warmup', '0', '--output', str(output)], capture_output=True, text=True, timeout=15)
                report = json.loads(output.read_text())
                self.assertNotIn('synthetic-secret-body', output.read_text() + result.stdout + result.stderr)
                return result, report
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_correct_statuses_pass_and_skipped_auth_is_visible(self):
        result, report = self.run_measurement()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(report['passed'])
        self.assertEqual(report['skippedScenarios'], ['NFR-P04', 'NFR-P05'])
        self.assertEqual(len(report['results']), 4)

    def test_fast_unauthorized_success_must_fail_measurement(self):
        result, report = self.run_measurement(allow_private=True)
        self.assertEqual(result.returncode, 1)
        self.assertFalse(report['passed'])
        private = next(item for item in report['results'] if item['id'] == 'NFR-S01')
        self.assertEqual(private['failedResponses'], 5)
        self.assertFalse(private['passed'])

    def test_rejects_remote_or_unbounded_measurements_before_requests(self):
        for args in [('--origin', 'http://external.example'), ('--origin', 'http://user:password@localhost'), ('--samples', '101'), ('--warmup', '-1')]:
            with self.subTest(args=args):
                result = subprocess.run([sys.executable, str(ROOT / 'scripts/demo/measure-nfr.py'), *args], capture_output=True, text=True, timeout=5)
                self.assertEqual(result.returncode, 2)


if __name__ == '__main__':
    unittest.main()
