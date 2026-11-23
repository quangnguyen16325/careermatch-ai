import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { AdminService } from '../dist/admin/admin.service.js';
import { NotificationsService } from '../dist/notifications/notifications.service.js';

assert.equal(process.env.ADMIN_TEST_DISPOSABLE, '1');

const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const notifService = new NotificationsService({ client: p });
const service = new AdminService({ client: p }, notifService);

let adminUser, studentUser, employerUser, company, job, report1, report2;

try {
  // 1. Seed users and profiles
  adminUser = await p.user.create({
    data: {
      email: `admin-${randomUUID()}@example.com`,
      passwordHash: 'fixture-hash',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  company = await p.company.create({
    data: {
      name: `Company-${randomUUID()}`,
      website: 'https://fixture.company.local',
      verificationStatus: 'VERIFIED',
    },
  });

  employerUser = await p.user.create({
    data: {
      email: `employer-${randomUUID()}@example.com`,
      passwordHash: 'fixture-hash',
      role: 'EMPLOYER',
      status: 'ACTIVE',
      employer: {
        create: {
          fullName: 'Fixture Employer',
          position: 'HR Lead',
          companyId: company.id,
        },
      },
    },
  });

  studentUser = await p.user.create({
    data: {
      email: `student-${randomUUID()}@example.com`,
      passwordHash: 'fixture-hash',
      role: 'STUDENT',
      status: 'ACTIVE',
      student: {
        create: {
          fullName: 'Fixture Student',
          headline: 'Software Engineer in Training',
          location: 'Danang, VN',
        },
      },
    },
  });

  job = await p.job.create({
    data: {
      companyId: company.id,
      title: 'Fixture Job for Admin Testing',
      description: 'Job description for testing',
      status: 'PUBLISHED',
    },
  });

  // 2. Verify getUsers query with profile relations (resolves fullName & company.website)
  const usersResult = await service.getUsers({ page: 1, limit: 10 });
  assert.ok(usersResult.items.length >= 3);
  const foundStudent = usersResult.items.find((u) => u.id === studentUser.id);
  assert.ok(foundStudent);
  assert.equal(foundStudent.student?.fullName, 'Fixture Student');

  const foundEmployer = usersResult.items.find((u) => u.id === employerUser.id);
  assert.ok(foundEmployer);
  assert.equal(foundEmployer.employer?.fullName, 'Fixture Employer');
  assert.equal(foundEmployer.employer?.company?.website, 'https://fixture.company.local');

  // 3. Verify getUserById
  const singleUser = await service.getUserById(studentUser.id);
  assert.equal(singleUser.id, studentUser.id);
  assert.equal(singleUser.student?.fullName, 'Fixture Student');

  // 4. Verify updateUserStatus
  const suspended = await service.updateUserStatus(adminUser.id, studentUser.id, {
    status: 'SUSPENDED',
    reason: 'Policy violation',
  });
  assert.equal(suspended.status, 'SUSPENDED');

  const reloadedUser = await p.user.findUnique({ where: { id: studentUser.id } });
  assert.equal(reloadedUser?.status, 'SUSPENDED');

  // Verify self-suspension guard
  await assert.rejects(
    service.updateUserStatus(adminUser.id, adminUser.id, { status: 'SUSPENDED' }),
    (err) => err.getResponse().code === 'CANNOT_SUSPEND_ADMIN' || err.getResponse().code === 'CANNOT_MODIFY_SELF_STATUS',
  );

  // Verify unsupported moderation status rejected
  await assert.rejects(
    service.updateUserStatus(adminUser.id, studentUser.id, { status: 'PENDING_VERIFICATION' }),
    (err) => err.getResponse().code === 'INVALID_STATUS_TRANSITION',
  );

  // 5. Verify createReport target validations
  report1 = await service.createReport(studentUser.id, {
    targetType: 'JOB',
    targetId: job.id,
    reason: 'Misleading description',
  });
  assert.equal(report1.targetType, 'JOB');
  assert.equal(report1.status, 'OPEN');

  report2 = await service.createReport(studentUser.id, {
    targetType: 'COMPANY',
    targetId: company.id,
    reason: 'Unverified company info',
  });
  assert.equal(report2.targetType, 'COMPANY');

  // Verify non-existent target throws
  await assert.rejects(
    service.createReport(studentUser.id, {
      targetType: 'JOB',
      targetId: randomUUID(),
      reason: 'Ghost job',
    }),
    (err) => err.getResponse().code === 'JOB_NOT_FOUND',
  );

  // 6. Verify getReports & updateReportStatus
  const reportsResult = await service.getReports({ page: 1, limit: 10 });
  assert.ok(reportsResult.items.length >= 2);

  const resolved = await service.updateReportStatus(adminUser.id, report1.id, {
    status: 'RESOLVED',
    resolutionNotes: 'Handled by admin',
  });
  assert.equal(resolved.status, 'RESOLVED');
  assert.ok(resolved.resolvedAt !== null);

  // 7. Verify dashboard metrics
  const metrics = await service.getDashboardMetrics();
  assert.ok(metrics.users.total >= 3);
  assert.ok(metrics.companies.total >= 1);
  assert.ok(metrics.jobs.total >= 1);
  assert.ok(metrics.reports.total >= 2);

  // 8. Verify audit logs query
  const auditLogs = await service.getAuditLogs({ page: 1, limit: 10 });
  assert.ok(auditLogs.items.length >= 1);
  assert.ok(auditLogs.items.some((log) => log.actorId === adminUser.id));

  console.log('PASS admin users, status guard, target validations, reports, dashboard metrics, and audit logs on PostgreSQL');
} finally {
  if (report1) await p.report.deleteMany({ where: { id: report1.id } });
  if (report2) await p.report.deleteMany({ where: { id: report2.id } });
  if (job) await p.job.deleteMany({ where: { id: job.id } });
  if (company) await p.company.deleteMany({ where: { id: company.id } });
  if (studentUser) {
    await p.studentProfile.deleteMany({ where: { userId: studentUser.id } });
    await p.auditLog.deleteMany({ where: { actorId: studentUser.id } });
    await p.user.deleteMany({ where: { id: studentUser.id } });
  }
  if (employerUser) {
    await p.employerProfile.deleteMany({ where: { userId: employerUser.id } });
    await p.auditLog.deleteMany({ where: { actorId: employerUser.id } });
    await p.user.deleteMany({ where: { id: employerUser.id } });
  }
  if (adminUser) {
    await p.auditLog.deleteMany({ where: { actorId: adminUser.id } });
    await p.user.deleteMany({ where: { id: adminUser.id } });
  }
  await p.$disconnect();
}
