import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { ApplicationsService } from '../dist/applications/applications.service.js';
import { InterviewsService } from '../dist/interviews/interviews.service.js';
assert.equal(process.env.LIFECYCLE_TEST_DISPOSABLE, '1');
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
let company, employer, student, job, application;
const apps = new ApplicationsService({ client: p });
try {
  company = await p.company.create({
    data: { name: 'Lifecycle test', verificationStatus: 'VERIFIED' },
  });
  employer = await p.user.create({
    data: {
      email: `${randomUUID()}@example.com`,
      passwordHash: 'test-only',
      role: 'EMPLOYER',
      status: 'ACTIVE',
      employer: { create: { fullName: 'Fixture', companyId: company.id } },
    },
  });
  student = await p.user.create({
    data: {
      email: `${randomUUID()}@example.com`,
      passwordHash: 'test-only',
      role: 'STUDENT',
      status: 'ACTIVE',
      student: {
        create: {
          fullName: 'Fixture',
          cvs: {
            create: {
              originalName: 'private.pdf',
              storageKey: 'private/' + randomUUID(),
              mimeType: 'application/pdf',
              sizeBytes: 100,
            },
          },
        },
      },
    },
    include: { student: true },
  });
  job = await p.job.create({
    data: {
      title: 'Lifecycle fixture',
      description: 'Lifecycle fixture description',
      status: 'PUBLISHED',
      companyId: company.id,
    },
  });
  application = await apps.applyForJob(student.id, job.id, {});
  await apps.reviewApplication(employer.id, application.id, {});
  await apps.shortlistApplication(employer.id, application.id, {});
  const detail = await apps.getApplicationById(
    employer.id,
    application.id,
    'EMPLOYER',
  );
  const list = await apps.getEmployerApplications(employer.id, {});
  assert.equal(JSON.stringify([detail, list]).includes('storageKey'), false);
  assert.equal(
    detail.student.cvs,
    undefined,
    'Do not expose unrelated latest CV as an application attachment',
  );
  // Pause after preflight, before the scheduling transaction acquires its row.
  let signal, resume;
  const entered = new Promise((resolve) => {
    signal = resolve;
  });
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  const proxy = new Proxy(p, {
    get(target, key) {
      if (key === '$transaction')
        return async (fn) => {
          signal();
          await gate;
          return p.$transaction(fn);
        };
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const scheduled = new InterviewsService({ client: proxy })
    .scheduleInterview(employer.id, application.id, {
      scheduledAt: new Date(Date.now() + 7200000).toISOString(),
      durationMin: 30,
      location: 'Room 1',
    })
    .then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
  await entered;
  try {
    await apps.rejectApplication(employer.id, application.id, {
      reason: 'Human review rejected this synthetic test application',
    });
  } finally {
    resume();
  }
  assert.equal(
    (await scheduled).error?.getResponse().code,
    'INVALID_STATE_TRANSITION',
  );
  assert.equal(
    (await p.application.findUniqueOrThrow({ where: { id: application.id } }))
      .status,
    'REJECTED',
  );
  assert.equal(
    await p.interview.count({ where: { applicationId: application.id } }),
    0,
  );
  // Exercise successful scheduling and student response on a fresh active state.
  await p.application.update({
    where: { id: application.id },
    data: { status: 'SHORTLISTED' },
  });
  const interviews = new InterviewsService({ client: p });
  const interview = await interviews.scheduleInterview(
    employer.id,
    application.id,
    {
      scheduledAt: new Date(Date.now() + 7200000).toISOString(),
      durationMin: 30,
      location: 'Room 1',
    },
  );
  await interviews.acceptInterview(student.id, interview.id);
  await apps.acceptApplication(employer.id, application.id, {
    note: 'Human entered fixture decision',
  });
  assert.equal(
    (await p.application.findUniqueOrThrow({ where: { id: application.id } }))
      .status,
    'ACCEPTED',
  );
  console.log(
    'PASS: apply/review/shortlist/schedule/respond/hiring outcome, private CV omission and deterministic scheduling versus rejection race',
  );
} finally {
  if (application) {
    await p.interview.deleteMany({ where: { applicationId: application.id } });
    await p.applicationStatusHistory.deleteMany({
      where: { applicationId: application.id },
    });
    await p.application.deleteMany({ where: { id: application.id } });
  }
  const ids = [employer?.id, student?.id].filter(Boolean);
  await p.notification.deleteMany({ where: { userId: { in: ids } } });
  await p.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  if (job) await p.job.deleteMany({ where: { id: job.id } });
  await p.user.deleteMany({ where: { id: { in: ids } } });
  if (company) await p.company.deleteMany({ where: { id: company.id } });
  await p.$disconnect();
}
