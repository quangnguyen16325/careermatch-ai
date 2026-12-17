import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { io } from 'socket.io-client';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { PasswordService } from '../dist/auth/password.service.js';
import { NotificationsService } from '../dist/notifications/notifications.service.js';
assert.equal(process.env.NOTIFICATIONS_TEST_DISPOSABLE, '1');
const base = process.env.NOTIFICATIONS_TEST_BASE_URL || 'http://web';
assert.ok(['web', 'localhost', '127.0.0.1'].includes(new URL(base).hostname));
const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const users = [],
  sockets = [];
let company, job, application, secondary;
const password = 'FixturePassword123!';
const service = new NotificationsService({ client: p });
const received = [[], [], []];
async function waitFor(fn, label, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await delay(50);
  }
  throw new Error('Timed out: ' + label);
}
async function login(user) {
  const response = await fetch(
    `http://127.0.0.1:${process.env.API_PORT || 3000}/api/v1/auth/login`,
    {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password }),
    },
  );
  assert.equal(response.status, 200);
  return {
    body: await response.json(),
    cookie: response.headers.get('set-cookie').split(';')[0],
  };
}
async function connect(url, token, index) {
  const socket = io(url, {
    transports: ['websocket'],
    auth: { token },
    extraHeaders: { Origin: origin },
    reconnection: false,
  });
  sockets.push(socket);
  socket.on('notification:new', (value) => received[index].push(value));
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Socket authentication timeout')),
      5000,
    );
    socket.once('connected', () => {
      clearTimeout(timeout);
      resolve();
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  return socket;
}
try {
  await waitFor(async () => {
    try {
      return (await fetch(base + '/api/v1/health')).ok;
    } catch {
      return false;
    }
  }, 'primary API readiness');
  const passwordHash = await new PasswordService().hash(password);
  for (let n = 0; n < 2; n++)
    users.push(
      await p.user.create({
        data: {
          email: randomUUID() + '@example.com',
          passwordHash,
          role: 'STUDENT',
          status: 'ACTIVE',
          student: { create: { fullName: 'Realtime fixture' } },
        },
        include: { student: true },
      }),
    );
  const [a, b] = await Promise.all(users.map(login));
  // A second real API process joins the same PostgreSQL outbox and Redis rooms.
  secondary = spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, API_PORT: '3101' },
    stdio: 'ignore',
  });
  await waitFor(
    async () => {
      try {
        return (await fetch('http://127.0.0.1:3101/api/v1/health')).ok;
      } catch {
        return false;
      }
    },
    'secondary API',
    15000,
  );
  const first = await connect(base, a.body.accessToken, 0);
  await connect('http://127.0.0.1:3101', a.body.accessToken, 1);
  await connect(base, b.body.accessToken, 2);
  // Exercise the actual recruitment service which writes tx.notification directly.
  company = await p.company.create({
    data: { name: 'Realtime fixture', verificationStatus: 'VERIFIED' },
  });
  const employer = await p.user.create({
    data: {
      email: randomUUID() + '@example.com',
      passwordHash,
      role: 'EMPLOYER',
      status: 'ACTIVE',
      employer: {
        create: { fullName: 'Employer fixture', companyId: company.id },
      },
    },
  });
  users.push(employer);
  job = await p.job.create({
    data: {
      companyId: company.id,
      title: 'Realtime integration',
      description: 'Synthetic real recruitment workflow',
      status: 'PUBLISHED',
    },
  });
  const { ApplicationsService } =
    await import('../dist/applications/applications.service.js');
  const apps = new ApplicationsService({ client: p });
  application = await apps.applyForJob(users[0].id, job.id, {});
  await apps.shortlistApplication(employer.id, application.id, {
    note: 'Human shortlisted this integration fixture.',
  });
  await waitFor(
    () =>
      received[0].some((x) => x.type === 'APPLICATION_SHORTLISTED') &&
      received[1].some((x) => x.type === 'APPLICATION_SHORTLISTED'),
    'domain notification delivered on both API replicas',
  );
  assert.equal(
    received[2].length,
    0,
    'Another user must never receive candidate data',
  );
  // Rolled-back helper writes cannot escape through realtime or a partial inbox.
  await assert.rejects(
    p.$transaction(async (tx) => {
      await service.createNotification(
        {
          userId: users[0].id,
          type: 'JOB_RECOMMENDATION',
          title: 'rolled-back',
          body: 'Must never appear',
        },
        tx,
      );
      await delay(1200);
      assert.ok(!received[0].some((x) => x.title === 'rolled-back'));
      throw new Error('rollback fixture');
    }),
    /rollback fixture/,
  );
  assert.equal(
    await p.notification.count({
      where: { userId: users[0].id, title: 'rolled-back' },
    }),
    0,
  );
  const note = await service.createNotification({
    userId: users[0].id,
    type: 'JOB_RECOMMENDATION',
    title: 'committed',
    body: 'Committed helper event',
  });
  await waitFor(
    () =>
      received[0].some((x) => x.id === note.id) &&
      received[1].some((x) => x.id === note.id),
    'committed event across Redis replicas',
  );
  const dedupKey = randomUUID();
  const repeated = await Promise.all(
    [1, 2].map(() =>
      service.createNotification({
        userId: users[0].id,
        eventKey: dedupKey,
        type: 'JOB_RECOMMENDATION',
        title: 'idempotent',
        body: 'One event despite concurrent retries',
      }),
    ),
  );
  assert.equal(repeated[0].id, repeated[1].id);
  await waitFor(
    () => received[0].some((x) => x.id === repeated[0].id),
    'idempotent event',
  );
  await delay(1200);
  assert.equal(received[0].filter((x) => x.id === repeated[0].id).length, 1);
  assert.equal(
    await p.notification.count({
      where: { userId: users[0].id, eventKey: dedupKey },
    }),
    1,
  );
  const newSocket = await connect(base, a.body.accessToken, 0);
  await delay(1200);
  assert.equal(
    received[0].filter((x) => x.id === repeated[0].id).length,
    1,
    'Reconnect must use inbox catch-up rather than replaying already dispatched events',
  );
  newSocket.disconnect();
  const authorized = { Authorization: `Bearer ${a.body.accessToken}` };
  const list = await fetch(
    base + '/api/v1/notifications?unreadOnly=true&limit=100',
    { headers: authorized },
  );
  assert.equal(list.status, 200);
  assert.ok((await list.json()).items.some((x) => x.id === note.id));
  assert.equal(
    (
      await fetch(base + `/api/v1/notifications/${note.id}`, {
        headers: { Authorization: `Bearer ${b.body.accessToken}` },
      })
    ).status,
    404,
  );
  let readEvent = false;
  first.on('notification:read', (value) => {
    if (value.id === note.id) readEvent = true;
  });
  assert.equal(
    (
      await fetch(base + `/api/v1/notifications/${note.id}/read`, {
        method: 'PATCH',
        headers: authorized,
      })
    ).status,
    200,
  );
  await waitFor(() => readEvent, 'committed read hint');
  // Session revocation is checked before every private event, not just handshake.
  const before = received[0].length;
  assert.equal(
    (
      await fetch(base + '/api/v1/auth/logout', {
        method: 'POST',
        headers: { Origin: origin, Cookie: a.cookie },
      })
    ).status,
    204,
  );
  await service.createNotification({
    userId: users[0].id,
    type: 'JOB_RECOMMENDATION',
    title: 'after-revocation',
    body: 'Must remain private',
  });
  await waitFor(
    () => !first.connected && !sockets[1].connected,
    'revoked socket disconnect',
  );
  assert.equal(received[0].length, before);
  assert.equal(received[2].length, 0);
  const denied = io(base, {
    transports: ['websocket'],
    auth: { token: b.body.accessToken },
    extraHeaders: { Origin: 'https://untrusted.example' },
    reconnection: false,
  });
  sockets.push(denied);
  await new Promise((resolve, reject) => {
    denied.once('connect_error', resolve);
    denied.once('connected', () =>
      reject(new Error('Untrusted origin connected')),
    );
    setTimeout(
      () => reject(new Error('Origin rejection timeout')),
      5000,
    ).unref();
  });
  console.log(
    'PASS concurrent idempotency and reconnect dedup; real HTTP inbox ownership, Nginx WebSocket proxy, two API/Redis replicas, recruitment event, transaction rollback, committed read event, revoked-session privacy and Origin rejection',
  );
} finally {
  for (const socket of sockets) socket.disconnect();
  if (secondary) {
    const stopped = new Promise((resolve) => secondary.once('exit', resolve));
    secondary.kill('SIGTERM');
    await Promise.race([stopped, delay(5000)]);
    if (secondary.exitCode === null) secondary.kill('SIGKILL');
  }
  if (application) {
    await p.applicationStatusHistory.deleteMany({
      where: { applicationId: application.id },
    });
    await p.application.deleteMany({ where: { id: application.id } });
  }
  if (job) await p.job.deleteMany({ where: { id: job.id } });
  const ids = users.map((x) => x.id);
  await p.notification.deleteMany({ where: { userId: { in: ids } } });
  await p.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await p.user.deleteMany({ where: { id: { in: ids } } });
  if (company) await p.company.deleteMany({ where: { id: company.id } });
  await p.$disconnect();
}
