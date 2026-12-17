import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '../dist/auth/session.service.js';
import { PasswordService } from '../dist/auth/password.service.js';
import { CvStorageService } from '../dist/cvs/cv-storage.service.js';
import { CvAnalysisService } from '../dist/cvs/cv-analysis.service.js';
import {
  CvAnalysisClient,
  AnalysisFailure,
} from '../dist/cvs/cv-analysis-client.js';
import { CvAnalysisWorker } from '../dist/cvs/cv-analysis.worker.js';
assert.equal(process.env.CV_ANALYSIS_TEST_DISPOSABLE, '1');
assert.equal(
  process.env.CV_ANALYSIS_WORKER_ENABLED,
  'false',
  'Disable automatic API worker for deterministic lifecycle/race tests',
);
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const config = new ConfigService(process.env),
  db = { client: p };
const sessions = new SessionService(db, new PasswordService(), config);
const storage = new CvStorageService(config);
const ai = new CvAnalysisClient(config);
const service = new CvAnalysisService(db, config, ai, storage);
const users = [],
  keys = [],
  createdSkills = [];
const base = 'http://127.0.0.1:3000/api/v1/students/me/cvs';
async function http(user, path, method = 'GET', body) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(user ? { Authorization: 'Bearer ' + user.token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return {
    status: response.status,
    headers: response.headers,
    body: response.status === 204 ? null : await response.json(),
  };
}
async function upload(user, name = 'analysis-readable.docx') {
  const bytes = await readFile('test/fixtures/' + name);
  const body = new FormData();
  body.append(
    'file',
    new Blob([bytes], {
      type: name.endsWith('pdf')
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    name,
  );
  const response = await fetch(base, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + user.token },
    body,
  });
  assert.equal(response.status, 201);
  const cv = await response.json();
  const raw = await p.cv.findUniqueOrThrow({ where: { id: cv.id } });
  keys.push(raw.storageKey);
  return cv;
}
async function waitStatus(id, expected) {
  const until = Date.now() + 10000;
  while (Date.now() < until) {
    const row = await p.cvAnalysis.findUniqueOrThrow({ where: { id } });
    if (row.status === expected) return row;
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.fail('Expected analysis status ' + expected);
}
const mockResult = {
  provider: 'mock',
  model: 'mock-keyword',
  modelVersion: 'fixture-v1',
  promptVersion: null,
  skills: [{ name: 'python', confidence: 0.9, evidence: 'Python' }],
  education: [],
  experience: [],
  projects: [],
  certificates: [],
  careerGoal: null,
};
try {
  const hash = await new PasswordService().hash('PipelineFixture123!');
  for (const role of ['STUDENT', 'STUDENT', 'EMPLOYER', 'ADMIN']) {
    const u = await p.user.create({
      data: {
        email: randomUUID() + '@example.com',
        passwordHash: hash,
        role,
        status: 'ACTIVE',
        ...(role === 'STUDENT'
          ? { student: { create: { fullName: 'Synthetic pipeline owner' } } }
          : {}),
      },
    });
    u.token = (
      await sessions.login({ email: u.email, password: 'PipelineFixture123!' })
    ).accessToken;
    users.push(u);
  }
  const [owner, other, employer, admin] = users;
  let skill = await p.skill.findFirst({
    where: { name: { equals: 'Python', mode: 'insensitive' } },
  });
  if (!skill) {
    skill = await p.skill.create({
      data: { name: 'Python', normalizedName: 'python' },
    });
    createdSkills.push(skill.id);
  }
  const cv = await upload(owner);
  for (const u of [null, other, employer, admin]) {
    const r = await http(u, '/' + cv.id + '/analyses', 'POST');
    assert.equal(r.status, !u ? 401 : u === other ? 404 : 403);
  }
  const profile = await p.studentProfile.findUniqueOrThrow({
    where: { userId: owner.id },
  });
  const attempts = await Promise.all([
    http(owner, '/' + cv.id + '/analyses', 'POST'),
    http(owner, '/' + cv.id + '/analyses', 'POST'),
  ]);
  assert.deepEqual(
    attempts.map((r) => r.status).sort((a, b) => a - b),
    [202, 409],
  );
  const queued = attempts.find((r) => r.status === 202).body;
  assert.equal(queued.status, 'QUEUED');
  assert.equal(queued.result, null);
  assert.equal(queued.summary, undefined);
  assert.equal(queued.processingToken, undefined);
  assert.equal(queued.storageKey, undefined);
  assert.equal((await http(owner, '/' + cv.id, 'DELETE')).status, 409);
  await assert.rejects(
    () =>
      p.cvAnalysis.create({
        data: { cvId: cv.id, provider: 'mock', model: 'mock-keyword' },
      }),
    (e) => e.code === 'P2002',
  );
  const worker = new CvAnalysisWorker(db, storage, ai, config);
  await worker.tick();
  let completed = await waitStatus(queued.id, 'COMPLETED');
  assert.equal(completed.modelVersion, 'mock-keyword-v1');
  assert.equal(completed.parserVersion, 'private-document-v1');
  assert.ok(completed.completedAt);
  assert.ok(completed.summary.skills.some((s) => s.name === 'python'));
  assert.equal(
    await p.cvExtractedSkill.count({
      where: { analysisId: queued.id, skillId: skill.id },
    }),
    1,
  );
  assert.equal(
    await p.notification.count({
      where: { userId: owner.id, eventKey: 'cv-analysis:' + queued.id },
    }),
    1,
  );
  assert.deepEqual(
    await p.studentProfile.findUniqueOrThrow({ where: { userId: owner.id } }),
    profile,
  );
  assert.equal(
    await p.studentSkill.count({ where: { student: { userId: owner.id } } }),
    0,
  );
  const owned = await http(owner, '/' + cv.id + '/analyses/' + queued.id);
  assert.equal(owned.status, 200);
  assert.equal(owned.headers.get('cache-control'), 'no-store');
  const proposed = owned.body.catalogSkills.find((item) => item.skillId === skill.id);
  const extracted = owned.body.result.skills.find((item) => item.name === 'python');
  assert.ok(proposed && extracted);
  assert.equal(proposed.evidence, extracted.evidence);
  assert.equal(proposed.confidence, extracted.confidence);
  assert.deepEqual(owned.body.result, completed.summary);
  for (const key of ['provider', 'model', 'modelVersion', 'parserVersion', 'promptVersion']) {
    assert.equal(owned.body[key], completed[key]);
  }
  assert.equal(
    (await http(other, '/' + cv.id + '/analyses/' + queued.id)).status,
    404,
  );
  assert.equal(
    (await http(owner, '/' + randomUUID() + '/analyses/' + queued.id)).status,
    404,
  );
  const rerun = await http(owner, '/' + cv.id + '/analyses', 'POST');
  assert.equal(rerun.status, 202);
  assert.notEqual(rerun.body.id, queued.id);
  // A new worker instance picks up a previously committed queue item after startup.
  const restarted = new CvAnalysisWorker(
    db,
    storage,
    ai,
    new ConfigService({ ...process.env, CV_ANALYSIS_WORKER_ENABLED: 'true' }),
  );
  restarted.onModuleInit();
  try {
    await waitStatus(rerun.body.id, 'COMPLETED');
  } finally {
    await restarted.onModuleDestroy();
  }
  const pdf = await upload(owner, 'analysis-readable.pdf');
  const pdfJob = await service.start(owner.id, pdf.id, false);
  await worker.tick();
  assert.equal(
    (await waitStatus(pdfJob.id, 'COMPLETED')).parserVersion,
    'private-document-v1',
  );
  // Two independently constructed workers cannot both call the provider for the same row.
  const race = await service.start(owner.id, cv.id, false);
  let calls = 0;
  const fake = {
    extract: async () => ({ text: 'Python', parserVersion: 'fixture-v1' }),
    analyze: async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 60));
      return mockResult;
    },
  };
  await Promise.all([
    new CvAnalysisWorker(db, storage, fake, config).tick(),
    new CvAnalysisWorker(db, storage, fake, config).tick(),
  ]);
  assert.equal(calls, 1);
  assert.equal((await waitStatus(race.id, 'COMPLETED')).status, 'COMPLETED');
  // Explicit consent is required for real-provider jobs, and stored durably per request.
  const geminiConfig = new ConfigService({
    ...process.env,
    CV_ANALYSIS_PROVIDER: 'gemini',
    CV_ANALYSIS_MODEL: 'configured-model',
  });
  const gemini = new CvAnalysisService(
    db,
    geminiConfig,
    new CvAnalysisClient(geminiConfig),
    storage,
  );
  await assert.rejects(
    () => gemini.start(owner.id, cv.id, false),
    (e) => e.response.code === 'AI_CONSENT_REQUIRED',
  );
  const consented = await gemini.start(owner.id, cv.id, true);
  assert.ok(
    (await p.cvAnalysis.findUniqueOrThrow({ where: { id: consented.id } }))
      .externalConsentAt,
  );
  const quota = {
    extract: fake.extract,
    analyze: async () => {
      throw new AnalysisFailure('AI_RATE_LIMITED');
    },
  };
  await new CvAnalysisWorker(db, storage, quota, config).tick();
  assert.equal(
    (await waitStatus(consented.id, 'FAILED')).errorCode,
    'AI_RATE_LIMITED',
  );
  assert.equal(
    await p.notification.count({
      where: { eventKey: 'cv-analysis:' + consented.id },
    }),
    0,
  );
  const suspended = await service.start(owner.id, pdf.id, false);
  await p.user.update({
    where: { id: owner.id },
    data: { status: 'SUSPENDED' },
  });
  await new CvAnalysisWorker(db, storage, fake, config).tick();
  assert.equal(
    (await waitStatus(suspended.id, 'FAILED')).errorCode,
    'ACCOUNT_SUSPENDED',
  );
  await p.user.update({ where: { id: owner.id }, data: { status: 'ACTIVE' } });
  // Expired worker lease fences late output, permits safe deletion, never retries a paid call.
  const stale = await service.start(owner.id, cv.id, false);
  let providerStarted = false;
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  const slow = {
    extract: fake.extract,
    analyze: async () => {
      providerStarted = true;
      await gate;
      return mockResult;
    },
  };
  const slowRun = new CvAnalysisWorker(db, storage, slow, config).tick();
  await waitStatus(stale.id, 'PROCESSING');
  for (let i = 0; i < 100 && !providerStarted; i++)
    await new Promise((r) => setTimeout(r, 30));
  assert.ok(providerStarted, 'Provider call started before lease interruption');
  await p.cvAnalysis.update({
    where: { id: stale.id },
    data: { leaseExpiresAt: new Date(Date.now() - 1000) },
  });
  await new CvAnalysisWorker(db, storage, fake, config).tick();
  assert.equal(
    (await waitStatus(stale.id, 'FAILED')).errorCode,
    'AI_WORKER_INTERRUPTED',
  );
  assert.equal((await http(owner, '/' + cv.id, 'DELETE')).status, 204);
  release();
  await slowRun;
  assert.equal(await p.cvAnalysis.count({ where: { id: stale.id } }), 0);
  assert.equal(
    await p.notification.count({
      where: { eventKey: 'cv-analysis:' + stale.id },
    }),
    0,
  );
  assert.equal(
    await p.auditLog.count({
      where: { entityId: stale.id, action: 'CV_ANALYSIS_FAILED' },
    }),
    1,
  );
  console.log(
    'PASS: owned durable PDF/DOCX analysis, concurrency/unique constraint, worker restart, metadata/catalog proposals, unchanged confirmed profile, consent, quota failure and stale-worker fencing',
  );
} finally {
  for (const key of keys)
    await unlink(join(process.env.CV_STORAGE_PATH, key)).catch(() => {});
  const ids = users.map((u) => u.id);
  await p.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await p.notification.deleteMany({ where: { userId: { in: ids } } });
  await p.user.deleteMany({ where: { id: { in: ids } } });
  await p.skill.deleteMany({ where: { id: { in: createdSkills } } });
  await p.$disconnect();
}
