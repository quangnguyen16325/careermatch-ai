import {
  ApplicationStatus,
  UserRole,
} from '../../src/generated/prisma/enums.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { SeedProfile } from './config.js';
import { demoEmail } from './helpers.js';
import { DEMO_APPLICATION_COVER_LETTER_PREFIX } from './applications.js';

export type ApplicationHistorySnapshot = {
  id: string;
  status: ApplicationStatus;
  history: {
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus;
    createdAt: Date;
  }[];
};

export function findApplicationHistoryIssues(
  applications: readonly ApplicationHistorySnapshot[],
): string[] {
  const issues: string[] = [];
  for (const application of applications) {
    const history = [...application.history];
    let previousStatus: ApplicationStatus | null = null;
    for (let start = 0; start < history.length; ) {
      let end = start + 1;
      while (
        end < history.length &&
        history[end]!.createdAt.getTime() === history[start]!.createdAt.getTime()
      ) {
        end += 1;
      }

      // Prisma orders by timestamp, but tied timestamps have no stable database
      // order. Reconstruct only a uniquely valid transition chain within each
      // tied group; leave ambiguous/invalid groups untouched so validation fails.
      const tiedEntries = history.slice(start, end);
      const orderedTiedEntries: typeof tiedEntries = [];
      const remaining = [...tiedEntries];
      let expectedFromStatus = previousStatus;
      while (remaining.length > 0) {
        const candidates = remaining
          .map((entry, index) => ({ entry, index }))
          .filter(({ entry }) => entry.fromStatus === expectedFromStatus);
        if (candidates.length !== 1) break;
        const { entry, index } = candidates[0]!;
        orderedTiedEntries.push(entry);
        expectedFromStatus = entry.toStatus;
        remaining.splice(index, 1);
      }
      if (remaining.length === 0) {
        history.splice(start, tiedEntries.length, ...orderedTiedEntries);
      }
      previousStatus = history[end - 1]?.toStatus ?? previousStatus;
      start = end;
    }
    if (history.length === 0) {
      issues.push(`${application.id}: missing status history`);
      continue;
    }
    if (history[0]!.fromStatus !== null) {
      issues.push(
        `${application.id}: first status history entry must have no previous status`,
      );
    }
    if (history[0]!.toStatus !== ApplicationStatus.SUBMITTED) {
      issues.push(
        `${application.id}: first status history entry must submit the application`,
      );
    }
    const last = history.at(-1)!;
    if (last.toStatus !== application.status)
      issues.push(
        `${application.id}: latest history status differs from application status`,
      );
    for (let index = 1; index < history.length; index += 1) {
      if (
        history[index]!.fromStatus !==
        history[index - 1]!.toStatus
      ) {
        issues.push(
          `${application.id}: status history transition chain is inconsistent`,
        );
        break;
      }
      if (
        history[index]!.createdAt <
        history[index - 1]!.createdAt
      ) {
        issues.push(
          `${application.id}: status history timestamps are out of order`,
        );
        break;
      }
    }
  }
  return issues;
}

export type SeedValidationSummary = {
  profile: SeedProfile['name'];
  totals: {
    users: number;
    usersByRole: Partial<Record<UserRole, number>>;
    usersByStatus: Record<string, number>;
    studentProfiles: number;
    employerProfiles: number;
    companiesByStatus: Record<string, number>;
    categories: number;
    skills: number;
    jobsByStatus: Record<string, number>;
    studentSkills: number;
    jobSkills: number;
    cvs: number;
    cvAnalysesByStatus: Record<string, number>;
    extractedSkills: number;
    matches: number;
    savedJobs: number;
    applicationsByStatus: Record<string, number>;
    applicationHistories: number;
    interviewsByStatus: Record<string, number>;
    notifications: number;
    notificationOutbox: number;
    reports: number;
    auditLogs: number;
  };
  checks: {
    seedManagedApplicationsChecked: number;
    applicationHistoryIssues: string[];
    demoJobsWithoutActiveEmployer: number;
    interviewApplicationsWithoutInterview: number;
    acceptedApplicationsWithoutInterview: number;
  };
};

export function seedIntegrityIssues(
  summary: Pick<SeedValidationSummary, 'checks'>,
): string[] {
  const issues = [...summary.checks.applicationHistoryIssues];
  if (summary.checks.demoJobsWithoutActiveEmployer > 0) {
    issues.push(
      `${summary.checks.demoJobsWithoutActiveEmployer} demo jobs have no active Employer owner`,
    );
  }
  if (summary.checks.interviewApplicationsWithoutInterview > 0) {
    issues.push(
      `${summary.checks.interviewApplicationsWithoutInterview} INTERVIEW applications have no interview`,
    );
  }
  if (summary.checks.acceptedApplicationsWithoutInterview > 0) {
    issues.push(
      `${summary.checks.acceptedApplicationsWithoutInterview} ACCEPTED applications have no interview`,
    );
  }
  return issues;
}

export function assertSeedIntegrity(
  summary: Pick<SeedValidationSummary, 'checks'>,
): void {
  const issues = seedIntegrityIssues(summary);
  if (issues.length > 0) {
    throw new Error(`Seed integrity validation failed:\n- ${issues.join('\n- ')}`);
  }
}

export function seedManagedApplicationWhere(
  studentEmails: readonly string[],
): Prisma.ApplicationWhereInput {
  return {
    AND: [
      { student: { user: { email: { in: [...studentEmails] } } } },
      {
        OR: [
          {
            coverLetter: {
              startsWith: DEMO_APPLICATION_COVER_LETTER_PREFIX,
            },
          },
          {
            AND: [
              { student: { user: { email: 'student.alex@careermatch.local' } } },
              {
                job: {
                  title: 'Backend Developer Intern',
                  company: { taxCode: '0312345678' },
                },
              },
            ],
          },
          {
            AND: [
              { student: { user: { email: 'student.baole@careermatch.local' } } },
              {
                job: {
                  title: 'Full-stack Web Developer Trainee',
                  company: { taxCode: '0312345678' },
                },
              },
            ],
          },
        ],
      },
    ],
  } satisfies Prisma.ApplicationWhereInput;
}

function groupCounts<T extends string>(
  entries: readonly { key: T; count: number }[],
): Record<string, number> {
  return Object.fromEntries(entries.map((entry) => [entry.key, entry.count]));
}

export async function validateSeedData(
  tx: Prisma.TransactionClient,
  profile: SeedProfile,
): Promise<SeedValidationSummary> {
  const studentEmails = [
    'student.alex@careermatch.local',
    'student.baole@careermatch.local',
    ...Array.from(
      { length: Math.max(profile.users.student - 2, 0) },
      (_, index) => demoEmail('student', index + 3),
    ),
  ];
  const managedApplicationsWhere = seedManagedApplicationWhere(studentEmails);
  const [
    users,
    usersByRole,
    usersByStatus,
    studentProfiles,
    employerProfiles,
    companiesByStatus,
    categories,
    skills,
    jobsByStatus,
    studentSkills,
    jobSkills,
    cvs,
    cvAnalysesByStatus,
    extractedSkills,
    matches,
    savedJobs,
    applicationsByStatus,
    applicationHistories,
    interviewsByStatus,
    notifications,
    notificationOutbox,
    reports,
    auditLogs,
    demoApplications,
    demoJobs,
    interviewApplicationsWithoutInterview,
    acceptedApplicationsWithoutInterview,
  ] = await Promise.all([
    tx.user.count(),
    tx.user.groupBy({ by: ['role'], _count: { _all: true } }),
    tx.user.groupBy({ by: ['status'], _count: { _all: true } }),
    tx.studentProfile.count(),
    tx.employerProfile.count(),
    tx.company.groupBy({ by: ['verificationStatus'], _count: { _all: true } }),
    tx.careerCategory.count(),
    tx.skill.count(),
    tx.job.groupBy({ by: ['status'], _count: { _all: true } }),
    tx.studentSkill.count(),
    tx.jobSkill.count(),
    tx.cv.count(),
    tx.cvAnalysis.groupBy({ by: ['status'], _count: { _all: true } }),
    tx.cvExtractedSkill.count(),
    tx.jobMatch.count(),
    tx.savedJob.count(),
    tx.application.groupBy({ by: ['status'], _count: { _all: true } }),
    tx.applicationStatusHistory.count(),
    tx.interview.groupBy({ by: ['status'], _count: { _all: true } }),
    tx.notification.count(),
    tx.notificationOutbox.count(),
    tx.report.count(),
    tx.auditLog.count(),
    tx.application.findMany({
      where: managedApplicationsWhere,
      select: {
        id: true,
        status: true,
        history: {
          select: { fromStatus: true, toStatus: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
    tx.job.findMany({
      where: { title: { startsWith: '[DEMO ' } },
      select: {
        company: {
          select: {
            employers: { select: { user: { select: { status: true } } } },
          },
        },
      },
    }),
    tx.application.count({
      where: {
        status: ApplicationStatus.INTERVIEW,
        ...managedApplicationsWhere,
        interviews: { none: {} },
      },
    }),
    tx.application.count({
      where: {
        status: ApplicationStatus.ACCEPTED,
        ...managedApplicationsWhere,
        interviews: { none: {} },
      },
    }),
  ]);
  const jobsSnapshot = demoApplications;
  const jobsWithoutActiveEmployer = demoJobs.filter(
    (job) =>
      !job.company.employers.some(
        (employer) => employer.user.status === 'ACTIVE',
      ),
  ).length;
  const roleMap: Partial<Record<UserRole, number>> = {};
  for (const entry of usersByRole) roleMap[entry.role] = entry._count._all;
  return {
    profile: profile.name,
    totals: {
      users,
      usersByRole: roleMap,
      usersByStatus: groupCounts(
        usersByStatus.map((entry) => ({
          key: entry.status,
          count: entry._count._all,
        })),
      ),
      studentProfiles,
      employerProfiles,
      companiesByStatus: groupCounts(
        companiesByStatus.map((entry) => ({
          key: entry.verificationStatus,
          count: entry._count._all,
        })),
      ),
      categories,
      skills,
      jobsByStatus: groupCounts(
        jobsByStatus.map((entry) => ({
          key: entry.status,
          count: entry._count._all,
        })),
      ),
      studentSkills,
      jobSkills,
      cvs,
      cvAnalysesByStatus: groupCounts(
        cvAnalysesByStatus.map((entry) => ({
          key: entry.status,
          count: entry._count._all,
        })),
      ),
      extractedSkills,
      matches,
      savedJobs,
      applicationsByStatus: groupCounts(
        applicationsByStatus.map((entry) => ({
          key: entry.status,
          count: entry._count._all,
        })),
      ),
      applicationHistories,
      interviewsByStatus: groupCounts(
        interviewsByStatus.map((entry) => ({
          key: entry.status,
          count: entry._count._all,
        })),
      ),
      notifications,
      notificationOutbox,
      reports,
      auditLogs,
    },
    checks: {
      seedManagedApplicationsChecked: jobsSnapshot.length,
      applicationHistoryIssues: findApplicationHistoryIssues(jobsSnapshot),
      demoJobsWithoutActiveEmployer: jobsWithoutActiveEmployer,
      interviewApplicationsWithoutInterview:
        interviewApplicationsWithoutInterview,
      acceptedApplicationsWithoutInterview:
        acceptedApplicationsWithoutInterview,
    },
  };
}
