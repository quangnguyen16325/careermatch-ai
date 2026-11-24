// Dedicated opt-in check: never discovered by the normal browser test suite.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
assert.equal(process.env.DEMO_TEST_DISPOSABLE, '1', 'Synthetic isolated demo stack required');
const port = Number(process.env.DEMO_HTTP_PORT || 8088);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const origin = `http://careermatch.test:${port}`;
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}),
  args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP careermatch.test 127.0.0.1, MAP mail.careermatch.test 127.0.0.1, MAP ai.careermatch.test 127.0.0.1'],
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(origin + '/sign-in.html');
  await page.getByLabel('Email address', { exact: true }).fill('recruiter.techcorp@careermatch.local');
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(origin + '/employer.html');
  await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor();
  const cookies = await context.cookies(origin + '/api/v1/auth/refresh');
  const refresh = cookies.find(cookie => cookie.path === '/api/v1/auth' && cookie.httpOnly);
  assert.ok(refresh); assert.equal(refresh.domain, 'careermatch.test'); assert.equal(refresh.secure, false);
  assert.ok(!(await page.evaluate(() => document.cookie)).includes(refresh.name));
  const result = await page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/refresh', { method: 'POST' });
    const data = await response.json();
    if (response.status !== 200 || !data.accessToken) throw new Error('Domain-origin refresh failed');
    const me = await fetch('/api/v1/auth/me', { headers: { Authorization: 'Bearer ' + data.accessToken } });
    const account = await me.json();
    if (me.status !== 200 || account.role !== 'EMPLOYER') throw new Error('Domain-origin session failed');
    const socket = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${location.host}/socket.io/?EIO=4&transport=websocket`);
      const timer = setTimeout(() => { ws.close(); reject(new Error('Domain WebSocket timeout')); }, 10000);
      ws.onerror = () => { clearTimeout(timer); ws.close(); reject(new Error('Domain WebSocket failed')); };
      ws.onmessage = event => {
        const packet = String(event.data);
        if (packet.startsWith('0')) ws.send('40' + JSON.stringify({ token: data.accessToken }));
        if (packet.startsWith('42')) {
          const [name, payload] = JSON.parse(packet.slice(2));
          if (name === 'connected') { clearTimeout(timer); ws.close(); resolve(payload.status === 'ok' && payload.userId === account.id); }
          if (name === 'error') { clearTimeout(timer); ws.close(); reject(new Error('Domain WebSocket authentication failed')); }
        }
      };
    });
    const rejected = await fetch('/api/v1/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    return { socket, rejectsBody: rejected.status === 400 };
  });
  assert.deepEqual(result, { socket: true, rejectsBody: true });
  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/local-domain-employer.png', fullPage: true });
  const recoveryStatus = await page.evaluate(async () => (await fetch('/api/v1/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'recruiter.techcorp@careermatch.local' }) })).status);
  assert.equal(recoveryStatus, 202);
  const mail = await context.newPage();
  await mail.goto(`http://mail.careermatch.test:${port}`);
  const domainLink = await mail.evaluate(async () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const messages = await (await fetch('/api/v1/messages')).json();
      for (const message of messages.messages || []) {
        if (!(message.To || []).some(recipient => recipient.Address === 'recruiter.techcorp@careermatch.local')) continue;
        const detail = await (await fetch('/api/v1/message/' + message.ID)).json();
        if ((detail.Text || '').includes('/reset-password#token=')) return detail.Text;
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    return '';
  });
  assert.ok(domainLink.includes(origin + '/reset-password#token='), 'Recovery uses demo domain');
  assert.ok(!domainLink.includes('localhost'));
  const ai = await context.newPage();
  await ai.goto(`http://ai.careermatch.test:${port}/docs`);
  await ai.getByText('Structured, explainable AI assistance.', { exact: false }).first().waitFor();
  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await student.goto(origin + '/');
  const cvRoundTrip = await student.evaluate(async () => {
    const login = await fetch('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'student.alex@careermatch.local', password: 'Password123!' }) });
    const session = await login.json();
    if (login.status !== 200 || !session.accessToken) throw new Error('Student domain login failed');
    const headers = { Authorization: 'Bearer ' + session.accessToken };
    const content = '%PDF-1.7\nSynthetic local-domain test\n%%EOF\n';
    const form = new FormData(); form.append('file', new Blob([content], { type: 'application/pdf' }), 'synthetic-demo.pdf');
    const upload = await fetch('/api/v1/students/me/cvs', { method: 'POST', headers, body: form });
    const cv = await upload.json();
    if (upload.status !== 201 || !cv.id || cv.storageKey) throw new Error('Domain CV upload failed');
    let matches = false;
    try {
      const response = await fetch('/api/v1/students/me/cvs/' + cv.id + '/download', { headers });
      matches = response.status === 200 && await response.text() === content;
    } finally {
      const deleted = await fetch('/api/v1/students/me/cvs/' + cv.id, { method: 'DELETE', headers });
      if (deleted.status !== 204) throw new Error('Domain CV cleanup failed');
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    }
    return matches;
  });
  assert.equal(cvRoundTrip, true);
  await studentContext.close();
  await page.goto(origin + '/sign-in.html');
  await page.evaluate(async () => { await fetch('/api/v1/auth/logout', { method: 'POST' }); });
  const afterLogout = await page.evaluate(async () => (await fetch('/api/v1/auth/refresh', { method: 'POST' })).status);
  assert.equal(afterLogout, 401);
  console.log('PASS: real domain browser login, HttpOnly cookie, refresh, authenticated WebSocket, reset-link origin, private CV round-trip, Mailpit, AI docs and logout');
  await context.close();
} finally { await browser.close(); }
