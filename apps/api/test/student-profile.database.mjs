import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '../dist/auth/session.service.js';
import { PasswordService } from '../dist/auth/password.service.js';
assert.equal(process.env.STUDENT_PROFILE_TEST_DISPOSABLE, '1');
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const base = 'http://127.0.0.1:3000/api/v1',
  users = [],
  skills = [];
// Create genuine session records/tokens through the same service as the API.
// Fixture setup must not consume the login limiter already exercised by other suites.
const sessions = new SessionService(
  { client: p },
  new PasswordService(),
  new ConfigService(process.env),
);
async function call(path, token, method = 'GET', body) {
  const r = await fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, headers: r.headers, body: await r.json() };
}
async function login(user) {
  return (
    await sessions.login({ email: user.email, password: 'ProfileFixture123!' })
  ).accessToken;
}

try {
  const deadline = Date.now() + 10000;
  while (true) {
    try {
      if ((await fetch(base + '/health')).ok) break;
    } catch {}
    if (Date.now() > deadline) throw new Error('API readiness timeout');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const passwordHash = await new PasswordService().hash('ProfileFixture123!');
  for (const [role, profile] of [
    ['STUDENT', true],
    ['STUDENT', true],
    ['STUDENT', false],
    ['EMPLOYER', false],
    ['ADMIN', false],
  ]) {
    users.push(
      await p.user.create({
        data: {
          email: randomUUID() + '@example.com',
          passwordHash,
          role,
          status: 'ACTIVE',
          ...(profile
            ? { student: { create: { fullName: 'Profile fixture' } } }
            : {}),
        },
        include: { student: true },
      }),
    );
  }
  // Login hashing intentionally limits concurrent work; do not exceed that guard.
  const tokens = [];
  for (const user of users) tokens.push(await login(user));
  const [a, b, c, employer, admin] = tokens;
  const path = '/students/me/profile';
  assert.equal((await call(path)).status, 401);
  for (const token of [employer, admin])
    assert.equal((await call(path, token)).status, 403);
  assert.equal((await call(path, 'invalid-token')).status, 401);
  assert.equal((await call(path, c)).status, 404);
  const created = await call(path, c, 'POST', {
    fullName: ' Newly created ',
    education: [],
    projects: [],
    careerGoal: 'Develop APIs',
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.fullName, 'Newly created');
  assert.equal(created.body.version, 0);
  assert.equal(
    (await call(path, c, 'POST', { fullName: 'Duplicate' })).status,
    409,
  );
  let mine = await call(path, a);
  assert.equal(mine.status, 200);
  assert.equal(mine.headers.get('cache-control'), 'no-store');
  assert.equal(mine.body.version, 0);
  assert.deepEqual(mine.body.education, []);
  const data = {
    expectedVersion: 0,
    fullName: 'Updated fixture',
    headline: 'Backend student',
    biography: null,
    careerGoal: 'Build reliable APIs',
    location: 'Da Nang',
    graduationYear: 2027,
    education: [
      {
        institution: 'VKU',
        qualification: 'Bachelor',
        fieldOfStudy: 'Computer Science',
        startDate: '2024-09-01',
        endDate: null,
      },
    ],
    experience: [
      {
        employer: 'Example Company',
        title: 'Intern',
        startDate: '2025-06-01',
        endDate: '2025-09-01',
        description: 'API implementation',
      },
    ],
    projects: [
      {
        name: 'Career API',
        description: 'Student career project',
        url: 'https://example.com/project',
      },
    ],
  };
  const saved = await call(path, a, 'PATCH', data);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.version, 1);
  assert.deepEqual(saved.body.education, data.education);
  assert.deepEqual(saved.body.projects, data.projects);
  const again = await call(path, a);
  assert.deepEqual(again.body, saved.body);
  for (const key of ['userId', 'passwordHash', 'cvs', 'storageKey'])
    assert.equal(key in again.body, false);
  assert.equal((await call(path, b)).body.fullName, 'Profile fixture');
  for (const payload of [
    { ...data, userId: users[1].id },
    {
      ...data,
      education: [
        { institution: 'VKU', qualification: 'BSc', startDate: '2025-02-30' },
      ],
    },
    {
      ...data,
      expectedVersion: 1,
      education: [
        {
          institution: 'VKU',
          qualification: 'BSc',
          startDate: '2025-09-01',
          endDate: '2025-06-01',
        },
      ],
    },
  ])
    assert.equal((await call(path, a, 'PATCH', payload)).status, 400);
  assert.equal(
    (
      await call(`/students/${users[1].student.id}/profile`, a, 'PATCH', {
        fullName: 'Cross owner',
      })
    ).status,
    404,
  );
  const race = await Promise.all(
    ['first', 'second'].map((headline) =>
      call(path, a, 'PATCH', { expectedVersion: 1, headline }),
    ),
  );
  assert.deepEqual(
    race.map((x) => x.status).sort((x, y) => x - y),
    [200, 409],
  );
  assert.equal(
    race.find((x) => x.status === 409).body.code,
    'PROFILE_VERSION_CONFLICT',
  );
  assert.equal((await call(path, a)).body.version, 2);
  for (const name of ['Z fixture ' + randomUUID(), 'A fixture ' + randomUUID()])
    skills.push(
      await p.skill.create({
        data: { name, normalizedName: name.toLowerCase() },
      }),
    );
  const selected = await call('/students/me/skills', a, 'PUT', {
    expectedVersion: 2,
    skills: [
      { skillId: skills[0].id, level: 3 },
      { skillId: skills[1].id, level: null },
    ],
  });
  assert.equal(selected.status, 200);
  assert.equal(selected.body.version, 3);
  assert.equal(selected.body.skills[0].name, skills[1].name);
  assert.ok(selected.body.skills.every((x) => x.source === 'MANUAL'));
  const beforeAudits = await p.auditLog.count({
    where: { actorId: users[0].id },
  });
  for (const skillList of [
    [{ skillId: skills[0].id }, { skillId: skills[0].id.toUpperCase() }],
    [{ skillId: randomUUID() }],
    [{ skillId: skills[0].id, level: 6 }],
  ])
    assert.equal(
      (
        await call('/students/me/skills', a, 'PUT', {
          expectedVersion: 3,
          skills: skillList,
        })
      ).status,
      400,
    );
  assert.equal((await call(path, a)).body.version, 3);
  assert.deepEqual((await call(path, a)).body.skills, selected.body.skills);
  assert.equal(
    await p.auditLog.count({ where: { actorId: users[0].id } }),
    beforeAudits,
  );
  // Profile and skill updates share the same version lock and cannot silently win together.
  const crossRace = await Promise.all([
    call(path, a, 'PATCH', {
      expectedVersion: 3,
      careerGoal: 'Human updated goal',
    }),
    call('/students/me/skills', a, 'PUT', { expectedVersion: 3, skills: [] }),
  ]);
  assert.deepEqual(
    crossRace.map((x) => x.status).sort((x, y) => x - y),
    [200, 409],
  );
  const cleared = await call('/students/me/skills', a, 'PUT', {
    expectedVersion: 4,
    skills: [],
  });
  assert.equal(cleared.status, 200);
  assert.deepEqual(cleared.body.skills, []);
  assert.equal(cleared.body.version, 5);
  // Clearing one nested section preserves unrelated education and projects.
  const clearedExperience = await call(path, a, 'PATCH', {
    expectedVersion: 5,
    experience: [],
    headline: null,
  });
  assert.equal(clearedExperience.status, 200);
  assert.deepEqual(clearedExperience.body.experience, []);
  assert.deepEqual(clearedExperience.body.education, data.education);
  assert.deepEqual(clearedExperience.body.projects, data.projects);
  assert.equal(clearedExperience.body.headline, null);
  assert.equal(
    (await call(path, a, 'PATCH', { expectedVersion: 6 })).status,
    400,
  );
  assert.equal((await call(path, b)).body.version, 0);
  console.log(
    'PASS real Student profile create/read/update, structured career sections, validation, role and ownership isolation, privacy, persisted manual skills, duplicate/unknown rollback, deterministic concurrent profile/skill saves, and audit atomicity',
  );
} finally {
  const ids = users.map((x) => x.id);
  await p.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await p.user.deleteMany({ where: { id: { in: ids } } });
  await p.skill.deleteMany({ where: { id: { in: skills.map((x) => x.id) } } });
  await p.$disconnect();
}
