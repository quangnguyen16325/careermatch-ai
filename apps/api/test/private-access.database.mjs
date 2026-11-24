import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { SignJWT, decodeJwt } from 'jose';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '../dist/auth/session.service.js';
import { PasswordService } from '../dist/auth/password.service.js';

assert.equal(
  process.env.PRIVATE_ACCESS_TEST_DISPOSABLE,
  '1',
  'Requires an isolated disposable stack',
);
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const sessions = new SessionService(
  { client: db },
  new PasswordService(),
  new ConfigService(process.env),
);
const base = 'http://127.0.0.1:3000/api/v1';
const users = [],
  results = [];
const key = new TextEncoder().encode(process.env.JWT_ACCESS_SECRET);
const issuer = process.env.JWT_ISSUER || 'careermatch-api';
const audience = process.env.JWT_AUDIENCE || 'careermatch-web';
const pdf = Buffer.from('%PDF-1.7\nSynthetic access-control fixture\n%%EOF\n');
let uploadedId;
async function check(
  name,
  token,
  path,
  expected,
  { method = 'GET', body, code } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.equal(response.status, expected, name);
  const payload = response.status === 204 ? null : await response.json();
  if (code) assert.equal(payload.code, code, name);
  if (path.startsWith('/students/me/'))
    assert.equal(response.headers.get('cache-control'), 'no-store', name);
  if (expected >= 400) {
    const serialized = JSON.stringify(payload);
    for (const secret of [
      'passwordHash',
      'storageKey',
      'refreshToken',
      process.env.JWT_ACCESS_SECRET,
    ])
      assert.ok(!serialized.includes(secret), name + ': safe error');
  }
  results.push({
    case: name,
    expectedStatus: expected,
    actualStatus: response.status,
    passed: true,
  });
  return payload;
}
async function signed(user, overrides = {}, signingKey = key) {
  const claims = decodeJwt(user.token);
  const { exp: _exp, iat: _iat, ...rest } = claims;
  return new SignJWT({ ...rest, ...overrides })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + 300)
    .sign(signingKey);
}
try {
  const passwordHash = await new PasswordService().hash('AccessFixture123!');
  for (const role of ['STUDENT', 'STUDENT', 'EMPLOYER', 'ADMIN']) {
    const user = await db.user.create({
      data: {
        email: randomUUID() + '@example.com',
        passwordHash,
        role,
        status: 'ACTIVE',
        ...(role === 'STUDENT'
          ? { student: { create: { fullName: 'Private access fixture' } } }
          : {}),
      },
    });
    const login = await sessions.login({
      email: user.email,
      password: 'AccessFixture123!',
    });
    user.token = login.accessToken;
    user.refreshToken = login.refreshToken;
    user.sid = decodeJwt(user.token).sid;
    users.push(user);
  }
  const [owner, other, employer, admin] = users;
  const profile = '/students/me/profile';
  await check('owner profile access', owner.token, profile, 200);
  await check('missing token', null, profile, 401, {
    code: 'AUTHENTICATION_REQUIRED',
  });
  await check('malformed token', 'malformed', profile, 401, {
    code: 'AUTHENTICATION_REQUIRED',
  });
  const expired = await new SignJWT({ sid: owner.sid, role: 'STUDENT' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(owner.id)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt(Math.floor(Date.now() / 1000) - 120)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
    .sign(key);
  const badTokens = [
    ['expired signed token', expired],
    [
      'wrong signature',
      await signed(
        owner,
        {},
        new TextEncoder().encode('invalid-signing-key-at-least-32-bytes-long'),
      ),
    ],
    ['wrong issuer', await signed(owner, { iss: 'untrusted-issuer' })],
    ['wrong audience', await signed(owner, { aud: 'untrusted-client' })],
    ['cross-account session binding', await signed(owner, { sub: other.id })],
  ];
  for (const [name, token] of badTokens)
    await check(name, token, profile, 401, { code: 'AUTHENTICATION_REQUIRED' });
  for (const user of [employer, admin])
    await check(
      user.role + ' cannot use Student profile',
      user.token,
      profile,
      403,
      { code: 'FORBIDDEN' },
    );
  await check(
    'forged role cannot elevate live Employer',
    await signed(employer, { role: 'STUDENT' }),
    profile,
    403,
    { code: 'FORBIDDEN' },
  );
  await db.user.update({ where: { id: owner.id }, data: { role: 'EMPLOYER' } });
  await check(
    'live role downgrade overrides old Student claim',
    owner.token,
    profile,
    403,
    { code: 'FORBIDDEN' },
  );
  await db.user.update({
    where: { id: owner.id },
    data: { role: 'STUDENT', status: 'SUSPENDED' },
  });
  await check('live account suspension', owner.token, profile, 403, {
    code: 'ACCOUNT_SUSPENDED',
  });
  await db.user.update({
    where: { id: owner.id },
    data: { status: 'PENDING_VERIFICATION' },
  });
  await check('live account pending verification', owner.token, profile, 403, {
    code: 'EMAIL_NOT_VERIFIED',
  });
  await db.user.update({ where: { id: owner.id }, data: { status: 'ACTIVE' } });
  const otherBefore = await db.studentProfile.findUniqueOrThrow({
    where: { userId: other.id },
  });
  await check('owner ID body injection', owner.token, profile, 400, {
    method: 'PATCH',
    body: { expectedVersion: 0, userId: other.id, fullName: 'Forbidden edit' },
    code: 'VALIDATION_ERROR',
  });
  await check(
    'owner ID query injection',
    owner.token,
    profile + '?userId=' + other.id,
    200,
  );
  // Query parameters cannot change ownership: controller takes the identity only from the session.
  const own = await check(
    'query cannot select another profile',
    owner.token,
    profile + '?studentId=' + otherBefore.id,
    200,
  );
  assert.notEqual(own.id, otherBefore.id);
  await check(
    'guessed cross-user profile route',
    owner.token,
    '/students/' + other.id + '/profile',
    404,
  );
  assert.deepEqual(
    await db.studentProfile.findUniqueOrThrow({ where: { userId: other.id } }),
    otherBefore,
  );
  await db.authSession.update({
    where: { id: owner.sid },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await check('live session expiry', owner.token, profile, 401, {
    code: 'AUTHENTICATION_REQUIRED',
  });
  await db.authSession.update({
    where: { id: owner.sid },
    data: { expiresAt: new Date(Date.now() + 3600000), revokedAt: new Date() },
  });
  await check('revoked session rejects valid JWT', owner.token, profile, 401, {
    code: 'AUTHENTICATION_REQUIRED',
  });
  await db.authSession.update({
    where: { id: owner.sid },
    data: { revokedAt: null },
  });
  await sessions.logout(owner.refreshToken);
  await check('logout revokes access immediately', owner.token, profile, 401, {
    code: 'AUTHENTICATION_REQUIRED',
  });
  owner.token = (
    await sessions.login({ email: owner.email, password: 'AccessFixture123!' })
  ).accessToken;

  const form = new FormData();
  form.append(
    'file',
    new Blob([pdf], { type: 'application/pdf' }),
    'access-fixture.pdf',
  );
  const uploaded = await fetch(base + '/students/me/cvs', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + owner.token },
    body: form,
  });
  assert.equal(uploaded.status, 201);
  const cv = await uploaded.json();
  uploadedId = cv.id;
  assert.equal(cv.storageKey, undefined);
  const cvPath = '/students/me/cvs/' + cv.id;
  for (const [name, token, status, code] of [
    ['anonymous', null, 401, 'AUTHENTICATION_REQUIRED'],
    ['expired JWT', expired, 401, 'AUTHENTICATION_REQUIRED'],
    ['another Student', other.token, 404, 'RESOURCE_NOT_FOUND'],
    ['Employer', employer.token, 403, 'FORBIDDEN'],
    ['Admin', admin.token, 403, 'FORBIDDEN'],
  ]) {
    await check(
      name + ' cannot download owned CV',
      token,
      cvPath + '/download',
      status,
      { code },
    );
    await check(name + ' cannot delete owned CV', token, cvPath, status, {
      method: 'DELETE',
      code,
    });
  }
  await check(
    'unknown CV matches cross-owner rejection',
    other.token,
    '/students/me/cvs/' + randomUUID() + '/download',
    404,
    { code: 'RESOURCE_NOT_FOUND' },
  );
  const foreignList = await check(
    'another Student sees empty own CV list',
    other.token,
    '/students/me/cvs',
    200,
  );
  assert.equal(foreignList.total, 0);
  const raw = await db.cv.findUniqueOrThrow({ where: { id: cv.id } });
  const auditCount = await db.auditLog.count({ where: { entityId: cv.id } });
  await db.user.update({
    where: { id: owner.id },
    data: { status: 'SUSPENDED' },
  });
  await check(
    'suspension blocks CV download immediately',
    owner.token,
    cvPath + '/download',
    403,
    { code: 'ACCOUNT_SUSPENDED' },
  );
  await db.user.update({ where: { id: owner.id }, data: { status: 'ACTIVE' } });
  assert.equal(
    await db.auditLog.count({ where: { entityId: cv.id } }),
    auditCount,
  );
  assert.deepEqual(
    await db.cv.findUniqueOrThrow({ where: { id: cv.id } }),
    raw,
  );
  const download = await fetch(base + cvPath + '/download', {
    headers: { Authorization: 'Bearer ' + owner.token },
  });
  assert.equal(download.status, 200);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
  assert.equal(download.headers.get('cache-control'), 'no-store');
  results.push({
    case: 'denied operations preserve CV bytes and metadata',
    expectedStatus: 200,
    actualStatus: 200,
    passed: true,
  });
  await check('owner deletes own CV', owner.token, cvPath, 204, {
    method: 'DELETE',
  });
  await check(
    'deleted CV no longer downloadable',
    owner.token,
    cvPath + '/download',
    404,
    { code: 'RESOURCE_NOT_FOUND' },
  );
  assert.equal(await db.cv.count({ where: { id: cv.id } }), 0);

  const report = {
    task: 'CM-046',
    executedAt: new Date().toISOString(),
    environment: 'disposable Docker HTTP API/PostgreSQL',
    passed: results.length,
    failed: 0,
    cases: results,
  };
  const reportPath = resolve(
    process.env.PRIVATE_ACCESS_REPORT_PATH ||
      '/tmp/private-access-results.json',
  );
  await mkdir(resolve(reportPath, '..'), { recursive: true });
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  console.log(
    `PASS: ${results.length} private-access cases; redacted evidence: ${reportPath}`,
  );
} finally {
  if (uploadedId) {
    const remaining = await db.cv.findUnique({ where: { id: uploadedId } });
    if (remaining)
      await unlink(
        join(process.env.CV_STORAGE_PATH, remaining.storageKey),
      ).catch(() => {});
  }
  const ids = users.map((user) => user.id);
  await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
}
