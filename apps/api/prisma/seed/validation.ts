import {
  ApplicationStatus,
  UserRole,
} from '../../src/generated/prisma/enums.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { SeedProfile } from './config.js';
import { demoEmail } from './helpers.js';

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
    if (application.history.length === 0) {
      issues.push(`${application.id}: missing status history`);
      continue;
    }
    if (application.history[0]!.fromStatus !== null) {
      issues.push(
        `${application.id}: first status history entry must have no previous status`,
      );
    }
    const last = application.history.at(-1)!;
    if (last.toStatus !== application.status)
      issues.push(
        `${application.id}: latest history status differs from application status`,
      );
    for (let index = 1; index < application.history.length; index += 1) {
      if (
        application.history[index]!.fromStatus !==
        application.history[index - 1]!.toStatus
      ) {
        issues.push(
          `${application.id}: status history transition chain is inconsistent`,
        );
        break;
      }
      if (
        application.history[index]!.createdAt <
        application.history[index - 1]!.createdAt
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
    reports: number;
    auditLogs: number;
  };
  checks: {
    demoApplicationsChecked: number;
    applicationHistoryIssues: string[];
    demoJobsWithoutActiveEmployer: number;
    interviewApplicationsWithoutInterview: number;
    acceptedApplicationsWithoutInterview: number;
  };
};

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
    tx.report.count(),
    tx.auditLog.count(),
    tx.application.findMany({
      where: {
        student: { user: { email: { in: studentEmails } } },
        job: { title: { startsWith: '[DEMO ' } },
      },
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
        student: { user: { email: { in: studentEmails } } },
        job: { title: { startsWith: '[DEMO ' } },
        interviews: { none: {} },
      },
    }),
    tx.application.count({
      where: {
        status: ApplicationStatus.ACCEPTED,
        student: { user: { email: { in: studentEmails } } },
        job: { title: { startsWith: '[DEMO ' } },
        interviews: { none: {} },
      },
    }),
  ]);
  const jobsSnapshot = demoApplications as ApplicationHistorySnapshot[];
  const jobsWithoutActiveEmployer = (
    demoJobs as { company: { employers: { user: { status: string } }[] } }[]
  ).filter(
    (job) =>
      !job.company.employers.some(
        (employer) => employer.user.status === 'ACTIVE',
      ),
  ).length;
  const roleMap = Object.fromEntries(
    usersByRole.map((entry) => [entry.role, entry._count._all]),
  ) as Partial<Record<UserRole, number>>;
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
      reports,
      auditLogs,
    },
    checks: {
      demoApplicationsChecked: jobsSnapshot.length,
      applicationHistoryIssues: findApplicationHistoryIssues(jobsSnapshot),
      demoJobsWithoutActiveEmployer: jobsWithoutActiveEmployer,
      interviewApplicationsWithoutInterview:
        interviewApplicationsWithoutInterview,
      acceptedApplicationsWithoutInterview:
        acceptedApplicationsWithoutInterview,
    },
  };
}
