import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir, unlink, mkdir, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '../dist/auth/session.service.js';
import { PasswordService } from '../dist/auth/password.service.js';
assert.equal(process.env.CV_STORAGE_TEST_DISPOSABLE, '1');
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const sessions = new SessionService(
  { client: p },
  new PasswordService(),
  new ConfigService(process.env),
);
const base = 'http://127.0.0.1:3000/api/v1/students/me/cvs';
const root = process.env.CV_STORAGE_PATH;
assert.ok(root);
const users = [],
  keys = new Set();
const pdf = Buffer.from('%PDF-1.7\nSynthetic regression fixture\n%%EOF\n');
async function req(path, token, method = 'GET', body) {
  return fetch(base + path, {
    method,
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    ...(body ? { body } : {}),
  });
}
async function upload(
  token,
  bytes = pdf,
  name = 'cv.pdf',
  mime = 'application/pdf',
) {
  const body = new FormData();
  body.append('file', new Blob([bytes], { type: mime }), name);
  return req('', token, 'POST', body);
}
function safe(cv) {
  const keys = Object.keys(cv).sort();
  const base = ['createdAt', 'id', 'mimeType', 'originalName', 'sizeBytes'];
  const withAnalysis = [
    'createdAt',
    'id',
    'latestAnalysis',
    'mimeType',
    'originalName',
    'sizeBytes',
  ];
  assert.ok(
    JSON.stringify(keys) === JSON.stringify(base) ||
      JSON.stringify(keys) === JSON.stringify(withAnalysis),
    `Unexpected CV metadata keys: ${keys.join(', ')}`,
  );
}
try {
  const passwordHash = await new PasswordService().hash('CvFixture123!');
  for (const [role, profile] of [
    ['STUDENT', true],
    ['STUDENT', true],
    ['EMPLOYER', false],
    ['ADMIN', false],
    ['STUDENT', false],
  ]) {
    const u = await p.user.create({
      data: {
        email: randomUUID() + '@example.com',
        passwordHash,
        role,
        status: 'ACTIVE',
        ...(profile
          ? { student: { create: { fullName: 'Synthetic CV owner' } } }
          : {}),
      },
    });
    u.token = (
      await sessions.login({ email: u.email, password: 'CvFixture123!' })
    ).accessToken;
    users.push(u);
  }
  const [owner, other, employer, admin, noProfile] = users;
  assert.equal((await upload(null)).status, 401);
  for (const u of [employer, admin])
    assert.equal((await upload(u.token)).status, 403);
  assert.equal((await upload(noProfile.token)).status, 404);
  let r = await upload(owner.token);
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const cv = await r.json();
  safe(cv);
  assert.equal(cv.sizeBytes, pdf.length);
  const raw = await p.cv.findUniqueOrThrow({ where: { id: cv.id } });
  keys.add(raw.storageKey);
  assert.equal(raw.deletedAt, null);
  assert.deepEqual(await readFile(join(root, raw.storageKey)), pdf);
  assert.ok(!JSON.stringify(cv).includes(raw.storageKey));
  for (const token of [other.token, employer.token, admin.token]) {
    assert.equal(
      (await req('/' + cv.id + '/download', token)).status,
      token === other.token ? 404 : 403,
    );
    assert.equal(
      (await req('/' + cv.id, token, 'DELETE')).status,
      token === other.token ? 404 : 403,
    );
  }
  assert.equal(
    (await req('/' + randomUUID() + '/download', owner.token)).status,
    404,
  );
  r = await req('/' + cv.id + '/download', owner.token);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('content-disposition'), /^attachment;/);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), pdf);
  for (const [bytes, name, mime] of [
    [Buffer.from('fake'), 'cv.pdf', 'application/pdf'],
    [
      pdf,
      'cv.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    [
      await readFile('test/fixtures/cv-bomb.docx'),
      'cv.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  ]) {
    assert.equal((await upload(owner.token, bytes, name, mime)).status, 415);
  }
  r = await upload(owner.token, Buffer.alloc(10 * 1024 * 1024 + 1));
  assert.equal(r.status, 413);
  assert.equal((await r.json()).code, 'FILE_TOO_LARGE');
  assert.equal(
    await p.cv.count({ where: { student: { userId: owner.id } } }),
    1,
  );
  const docx = await readFile('test/fixtures/cv-valid.docx');
  r = await upload(
    owner.token,
    docx,
    'sample.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
  assert.equal(r.status, 201);
  const second = await r.json();
  safe(second);
  const secondRaw = await p.cv.findUniqueOrThrow({ where: { id: second.id } });
  keys.add(secondRaw.storageKey);
  r = await req('?page=1&pageSize=1', owner.token);
  let list = await r.json();
  assert.equal(list.total, 2);
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].id, second.id);
  safe(list.items[0]);
  list = await (await req('', other.token)).json();
  assert.equal(list.total, 0);
  const analysis = await p.cvAnalysis.create({
    data: {
      cvId: cv.id,
      provider: 'mock',
      model: 'mock-keyword',
      status: 'QUEUED',
    },
  });
  r = await req('/' + cv.id, owner.token, 'DELETE');
  assert.equal(r.status, 409);
  assert.equal((await r.json()).code, 'CV_ANALYSIS_IN_PROGRESS');
  assert.equal((await req('/' + cv.id + '/download', owner.token)).status, 200);
  await p.cvAnalysis.update({
    where: { id: analysis.id },
    data: { status: 'FAILED', errorCode: 'SYNTHETIC_TEST' },
  });
  // Force a genuine filesystem cleanup failure even as root: unlink cannot remove a directory.
  await unlink(join(root, raw.storageKey));
  await mkdir(join(root, raw.storageKey));
  r = await req('/' + cv.id, owner.token, 'DELETE');
  assert.equal(r.status, 503);
  assert.equal((await r.json()).code, 'CV_STORAGE_UNAVAILABLE');
  assert.ok((await p.cv.findUniqueOrThrow({ where: { id: cv.id } })).deletedAt);
  assert.equal((await req('/' + cv.id + '/download', owner.token)).status, 404);
  list = await (await req('', owner.token)).json();
  assert.equal(list.total, 1);
  assert.equal((await req('/' + cv.id, other.token, 'DELETE')).status, 404);
  await rmdir(join(root, raw.storageKey));
  assert.equal((await req('/' + cv.id, owner.token, 'DELETE')).status, 204);
  assert.equal(await p.cvAnalysis.count({ where: { cvId: cv.id } }), 0);
  assert.equal((await req('/' + cv.id, owner.token, 'DELETE')).status, 404);
  assert.equal(
    await p.auditLog.count({
      where: { actorId: owner.id, action: 'CV_DELETED', entityId: cv.id },
    }),
    1,
  );
  assert.equal((await req('/' + second.id, owner.token, 'DELETE')).status, 204);
  assert.ok(!(await readdir(root)).includes(secondRaw.storageKey));
  assert.equal(
    await p.auditLog.count({
      where: { actorId: owner.id, action: 'CV_UPLOADED' },
    }),
    2,
  );
  console.log(
    'PASS: CV upload/download/delete, content/size validation, ownership, real private bytes, active-analysis conflict, cleanup failure/retry, audit and cascade',
  );
} finally {
  for (const key of keys) {
    await unlink(join(root, key)).catch(() => {});
    await rmdir(join(root, key)).catch(() => {});
  }
  const ids = users.map((u) => u.id);
  await p.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await p.user.deleteMany({ where: { id: { in: ids } } });
  await p.$disconnect();
}
