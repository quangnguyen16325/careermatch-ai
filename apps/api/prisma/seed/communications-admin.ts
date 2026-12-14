import { NotificationType } from '../../src/generated/prisma/enums.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { SeedProfile } from './config.js';
import { demoEmail, stableSeedUuid } from './helpers.js';

const REPORT_REASONS = [
  'The job description does not explain the day-to-day responsibilities clearly.',
  'The listed requirements appear inconsistent with the advertised entry-level role.',
  'This posting may duplicate another demo listing and needs a review.',
  'The company profile contains information that should be verified.',
  'The job details may need clarification before candidates rely on them.',
] as const;
const REPORT_STATUSES = ['OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED'] as const;
export const DEMO_NOTIFICATION_EVENT_PREFIX = 'seed:';

type SeedNotification = Prisma.NotificationCreateManyInput & {
  eventKey: string;
  userId: string;
};

export function notificationIdentityKey(userId: string, eventKey: string): string {
  return JSON.stringify([userId, eventKey]);
}

export function selectPendingSeedNotifications<T extends { userId: string; eventKey: string }>(
  candidates: readonly T[],
  existing: readonly { userId: string; eventKey: string | null }[],
): T[] {
  const known = new Set(
    existing
      .filter((notification): notification is { userId: string; eventKey: string } => notification.eventKey !== null)
      .map((notification) => notificationIdentityKey(notification.userId, notification.eventKey)),
  );
  return candidates.filter((notification) => {
    const identity = notificationIdentityKey(notification.userId, notification.eventKey);
    if (known.has(identity)) return false;
    known.add(identity);
    return true;
  });
}

function chunks<T>(values: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

function adminEmails(profile: SeedProfile): string[] {
  return ['admin@careermatch.local', ...Array.from({ length: Math.max(profile.users.admin - 1, 0) }, (_, index) => demoEmail('admin', index + 2))];
}

/** Adds synthetic inbox, moderation and audit fixtures; it never writes to the outbox or sends email. */
export async function seedExpandedAdminScenarios(
  tx: Prisma.TransactionClient,
  profile: SeedProfile,
): Promise<{ notifications: number; reports: number; auditLogs: number }> {
  const empty = { notifications: 0, reports: 0, auditLogs: 0 };
  if (profile.name === 'minimal') return empty;

  const studentEmails = [
    'student.alex@careermatch.local', 'student.baole@careermatch.local',
    ...Array.from({ length: Math.max(profile.users.student - 2, 0) }, (_, index) => demoEmail('student', index + 3)),
  ];
  const applications = await tx.application.findMany({
    where: {
      student: { user: { email: { in: studentEmails } } },
      job: { OR: [{ title: { startsWith: '[DEMO ' } }, { company: { taxCode: '0312345678' }, title: { in: ['Backend Developer Intern', 'Full-stack Web Developer Trainee'] } }] },
    },
    select: {
      id: true, status: true, submittedAt: true,
      student: { select: { id: true, userId: true, fullName: true } },
      job: {
        select: {
          id: true,
          title: true,
          company: {
            select: {
              name: true,
              employers: { select: { userId: true } },
            },
          },
        },
      },
    },
    orderBy: { submittedAt: 'asc' },
  });
  const users = await tx.user.findMany({
    where: { email: { in: adminEmails(profile) } },
    select: { id: true, email: true, role: true },
  });
  const admins = users.filter((user) => user.role === 'ADMIN');
  const students = await tx.studentProfile.findMany({
    where: { user: { email: { in: studentEmails } } },
    select: { id: true, userId: true },
    orderBy: { user: { email: 'asc' } },
  });
  const companies = await tx.company.findMany({
    where: { OR: [{ taxCode: '0312345678' }, { taxCode: { startsWith: '99' } }] },
    select: { id: true, name: true, verificationStatus: true },
    orderBy: { taxCode: 'asc' },
  });
  const demoJobs = await tx.job.findMany({
    where: { OR: [{ title: { startsWith: '[DEMO ' } }, { company: { taxCode: '0312345678' }, title: { in: ['Backend Developer Intern', 'Full-stack Web Developer Trainee'] } }] },
    select: { id: true, title: true, status: true },
    orderBy: { title: 'asc' },
  });
  const notifications: SeedNotification[] = [];
  let notificationOrdinal = 0;
  const addNotification = (userId: string, eventKey: string, type: NotificationType, title: string, body: string, data: Prisma.InputJsonValue, date: Date) => {
    const readAt = notificationOrdinal % 3 === 0 ? new Date(date.getTime() + 86400000) : null;
    notifications.push({
      id: stableSeedUuid(`notification:${profile.name}:${userId}:${eventKey}`),
      userId, eventKey, type, title, body, data, createdAt: date, readAt,
    });
    notificationOrdinal += 1;
  };

  for (const application of applications) {
    for (const employerUserId of application.job.company.employers) {
      addNotification(
        employerUserId.userId,
        `seed:${profile.name}:application:${application.id}:received`,
        NotificationType.NEW_APPLICATION,
        'New demo application received',
        `${application.student.fullName} submitted an application for ${application.job.title}. This is synthetic demo data.`,
        { applicationId: application.id, jobId: application.job.id, syntheticDemo: true },
        application.submittedAt,
      );
    }
    const studentNotice: Partial<Record<string, { type: NotificationType; title: string; body: string }>> = {
      SHORTLISTED: { type: NotificationType.APPLICATION_SHORTLISTED, title: 'Demo application shortlisted', body: `Your application for ${application.job.title} is in the demo shortlist.` },
      INTERVIEW: { type: NotificationType.INTERVIEW_INVITATION, title: 'Demo interview invitation', body: `A synthetic interview scenario is available for ${application.job.title}. No invitation was sent externally.` },
      ACCEPTED: { type: NotificationType.APPLICATION_ACCEPTED, title: 'Demo hiring outcome recorded', body: `A synthetic accepted outcome is shown for ${application.job.title}.` },
      REJECTED: { type: NotificationType.APPLICATION_REJECTED, title: 'Demo application update', body: `A synthetic status example is shown for ${application.job.title}.` },
      WITHDRAWN: { type: NotificationType.APPLICATION_WITHDRAWN, title: 'Demo withdrawal recorded', body: `A synthetic student withdrawal example is shown for ${application.job.title}.` },
    };
    const notice = studentNotice[application.status];
    if (notice) addNotification(
      application.student.userId,
      `seed:${profile.name}:application:${application.id}:status:${application.status}`,
      notice.type, notice.title, notice.body,
      { applicationId: application.id, jobId: application.job.id, syntheticDemo: true },
      new Date(application.submittedAt.getTime() + 2 * 86400000),
    );
  }

  const demoMatches = await tx.jobMatch.findMany({
    where: { engineVersion: 'seed-demo-v1', student: { user: { email: { in: studentEmails } } } },
    select: { studentId: true, jobId: true, score: true, createdAt: true, job: { select: { title: true } } },
    orderBy: [{ score: 'desc' }, { createdAt: 'asc' }],
  });
  const matchesByStudent = new Map<string, typeof demoMatches>();
  for (const match of demoMatches) matchesByStudent.set(match.studentId, [...(matchesByStudent.get(match.studentId) ?? []), match]);
  for (const student of students) {
    for (const match of (matchesByStudent.get(student.id) ?? []).slice(0, 4)) {
      addNotification(
        student.userId,
        `seed:${profile.name}:recommendation:${student.id}:${match.jobId}`,
        NotificationType.JOB_RECOMMENDATION,
        'Demo job recommendation',
        `${match.job.title} is included in the synthetic recommendation examples. The displayed score is not a live AI result.`,
        { jobId: match.jobId, score: match.score, syntheticDemo: true },
        match.createdAt,
      );
    }
  }

  const demoAnalyses = await tx.cvAnalysis.findMany({
    where: { provider: 'seed-demo', cv: { student: { user: { email: { in: studentEmails } } } } },
    select: { id: true, completedAt: true, cv: { select: { student: { select: { userId: true } } } } },
  });
  for (const analysis of demoAnalyses) {
    addNotification(
      analysis.cv.student.userId,
      `seed:${profile.name}:cv-analysis:${analysis.id}`,
      NotificationType.CV_ANALYSIS_COMPLETED,
      'Demo CV analysis sample',
      'A synthetic CV analysis fixture is available; it was not produced by the live AI service.',
      { analysisId: analysis.id, syntheticDemo: true },
      analysis.completedAt ?? new Date('2026-10-01T00:00:00.000Z'),
    );
  }

  const pendingCompanies = companies.filter((company) => company.verificationStatus === 'PENDING');
  for (const [index, company] of pendingCompanies.entries()) {
    const admin = admins[index % Math.max(admins.length, 1)];
    if (admin) addNotification(admin.id, `seed:${profile.name}:company-verification:${company.id}`, NotificationType.COMPANY_VERIFICATION_REQUIRED, 'Demo company verification queue', `${company.name} is a synthetic pending-verification sample.`, { companyId: company.id, syntheticDemo: true }, new Date(Date.UTC(2026, 9, 1 + index)));
  }
  const pendingJobs = demoJobs.filter((job) => job.status === 'PENDING_APPROVAL');
  for (const [index, job] of pendingJobs.entries()) {
    const admin = admins[index % Math.max(admins.length, 1)];
    if (admin) addNotification(admin.id, `seed:${profile.name}:job-approval:${job.id}`, NotificationType.JOB_APPROVAL_REQUIRED, 'Demo job moderation sample', `${job.title} is a synthetic pending-approval example.`, { jobId: job.id, syntheticDemo: true }, new Date(Date.UTC(2026, 9, 10 + index)));
  }

  const reportsTarget = profile.name === 'demo' ? 40 : 200;
  const existingReports = await tx.report.findMany({ where: { id: { in: Array.from({ length: reportsTarget }, (_, index) => stableSeedUuid(`report:${profile.name}:${index + 1}`)) } }, select: { id: true } });
  const reportIds = new Set(existingReports.map((report) => report.id));
  const reportRows: Prisma.ReportCreateManyInput[] = [];
  const reporterIds = students.map((student) => student.userId);
  const reportTargets = [
    ...demoJobs.map((job) => ({ targetType: 'JOB', targetId: job.id })),
    ...companies.map((company) => ({ targetType: 'COMPANY', targetId: company.id })),
    ...students.map((student) => ({ targetType: 'USER', targetId: student.userId })),
  ];
  for (let index = 0; index < reportsTarget; index += 1) {
    const id = stableSeedUuid(`report:${profile.name}:${index + 1}`);
    if (reportIds.has(id)) continue;
    const status = REPORT_STATUSES[index % REPORT_STATUSES.length]!;
    const createdAt = new Date(Date.UTC(2026, 9, 1 + index));
    reportRows.push({
      id,
      reporterId: reporterIds[index % reporterIds.length]!,
      ...reportTargets[index % reportTargets.length]!,
      reason: REPORT_REASONS[index % REPORT_REASONS.length]!,
      status,
      createdAt,
      resolvedAt: status === 'RESOLVED' || status === 'DISMISSED' ? new Date(createdAt.getTime() + 86400000) : null,
    });
  }
  const adminForReport = admins[0];
  if (adminForReport) {
    for (const report of reportRows) {
      const reportId = report.id!;
      const reportDate = new Date(String(report.createdAt ?? Date.now()));
      addNotification(adminForReport.id, `seed:${profile.name}:report:${reportId}`, NotificationType.NEW_REPORT, 'New demo report', `A synthetic ${report.targetType} report is available for review.`, { reportId, targetType: report.targetType, syntheticDemo: true }, reportDate);
    }
  }

  const auditTarget = profile.name === 'demo' ? 300 : 1000;
  const targetEntities = [
    ...companies.map((item) => ({ entity: 'Company', entityId: item.id })),
    ...demoJobs.map((item) => ({ entity: 'Job', entityId: item.id })),
    ...applications.map((item) => ({ entity: 'Application', entityId: item.id })),
    ...reportRows.map((item) => ({ entity: 'Report', entityId: item.id! })),
  ];
  const actorIds = [...admins.map((admin) => admin.id), ...applications.flatMap((application) => application.job.company.employers.map((employer) => employer.userId))];
  const actions = ['DEMO_FIXTURE_COMPANY_REVIEW', 'DEMO_FIXTURE_JOB_REVIEW', 'DEMO_FIXTURE_APPLICATION_REVIEW', 'DEMO_FIXTURE_REPORT_REVIEW'] as const;
  const existingAuditIds = await tx.auditLog.findMany({ where: { id: { in: Array.from({ length: auditTarget }, (_, index) => stableSeedUuid(`audit:${profile.name}:${index + 1}`)) } }, select: { id: true } });
  const auditIdSet = new Set(existingAuditIds.map((entry) => entry.id));
  const auditRows: Prisma.AuditLogCreateManyInput[] = [];
  for (let index = 0; index < auditTarget; index += 1) {
    const id = stableSeedUuid(`audit:${profile.name}:${index + 1}`);
    if (auditIdSet.has(id) || !targetEntities.length || !actorIds.length) continue;
    const target = targetEntities[index % targetEntities.length]!;
    auditRows.push({
      id,
      actorId: actorIds[index % actorIds.length]!,
      action: actions[index % actions.length]!,
      entity: target.entity,
      entityId: target.entityId,
      metadata: { syntheticDemo: true, profile: profile.name, note: 'Sample audit row; not an action performed by a real user.' },
      createdAt: new Date(Date.UTC(2026, 8, 1 + (index % 90))),
    });
  }

  let notificationsCreated = 0;
  if (notifications.length > 0) {
    const recipientIds = [...new Set(notifications.map((notification) => notification.userId))];
    const existingNotifications = await tx.notification.findMany({
      where: {
        userId: { in: recipientIds },
        eventKey: { startsWith: `${DEMO_NOTIFICATION_EVENT_PREFIX}${profile.name}:` },
      },
      select: { userId: true, eventKey: true },
    });
    const pendingNotifications = selectPendingSeedNotifications(
      notifications,
      existingNotifications,
    );
    for (const chunk of chunks(pendingNotifications, 500)) {
      notificationsCreated += (
        await tx.notification.createMany({ data: chunk, skipDuplicates: true })
      ).count;
    }
  }
  let reportsCreated = 0;
  for (const chunk of chunks(reportRows, 250)) reportsCreated += (await tx.report.createMany({ data: chunk, skipDuplicates: true })).count;
  let auditLogsCreated = 0;
  for (const chunk of chunks(auditRows, 500)) auditLogsCreated += (await tx.auditLog.createMany({ data: chunk, skipDuplicates: true })).count;
  return { notifications: notificationsCreated, reports: reportsCreated, auditLogs: auditLogsCreated };
}
