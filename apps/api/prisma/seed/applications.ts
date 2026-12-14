import { ApplicationStatus, InterviewStatus } from '../../src/generated/prisma/enums.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { SeedProfile } from './config.js';
import { demoEmail, stableSeedUuid } from './helpers.js';

export type SeedHistoryStep = {
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actorRole: 'STUDENT' | 'EMPLOYER';
  reason: string;
};

export const DEMO_APPLICATION_COVER_LETTER_PREFIX =
  'Synthetic demo application for the ';

const INITIAL_SUBMISSION_REASON = 'Candidate submitted initial application.';

export function buildInitialSubmissionHistory(
  applicationId: string,
  changedById: string,
  submittedAt: Date,
): Prisma.ApplicationStatusHistoryCreateManyInput {
  return {
    id: stableSeedUuid(`application-history:${applicationId}:initial`),
    applicationId,
    fromStatus: null,
    toStatus: ApplicationStatus.SUBMITTED,
    changedById,
    reason: INITIAL_SUBMISSION_REASON,
    createdAt: submittedAt,
  };
}

export function canRepairInitialSubmissionHistory(
  existingHistory: readonly {
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus;
    createdAt: Date;
  }[],
  submittedAt: Date,
): boolean {
  if (existingHistory.length === 0) return true;

  const earliestTimestamp = Math.min(
    ...existingHistory.map((entry) => entry.createdAt.getTime()),
  );
  if (earliestTimestamp < submittedAt.getTime()) return false;

  // Do not rely on findFirst/orderBy tie behavior. Verify that every entry at
  // the earliest timestamp can form a unique chain beginning at SUBMITTED.
  const remaining = existingHistory
    .filter((entry) => entry.createdAt.getTime() === earliestTimestamp)
    .map((entry) => ({ ...entry }));
  let expectedFromStatus: ApplicationStatus | null = ApplicationStatus.SUBMITTED;
  while (remaining.length > 0) {
    const candidates = remaining
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => entry.fromStatus === expectedFromStatus);
    if (candidates.length !== 1) return false;
    const { entry, index } = candidates[0]!;
    expectedFromStatus = entry.toStatus;
    remaining.splice(index, 1);
  }
  return true;
}

/** Repairs only the known synthetic baseline fixtures; existing history is never updated or deleted. */
export async function ensureInitialSubmissionHistory(
  tx: Prisma.TransactionClient,
  application: { id: string; submittedAt: Date },
  studentUserId: string,
): Promise<boolean> {
  const initial = await tx.applicationStatusHistory.findFirst({
    where: {
      applicationId: application.id,
      fromStatus: null,
      toStatus: ApplicationStatus.SUBMITTED,
    },
    select: { id: true },
  });
  if (initial) return false;

  const existingHistory = await tx.applicationStatusHistory.findMany({
    where: { applicationId: application.id },
    orderBy: { createdAt: 'asc' },
    select: { fromStatus: true, toStatus: true, createdAt: true },
  });
  if (!canRepairInitialSubmissionHistory(existingHistory, application.submittedAt)) {
    throw new Error(
      `Cannot safely repair initial history for baseline application ${application.id}.`,
    );
  }

  await tx.applicationStatusHistory.create({
    data: buildInitialSubmissionHistory(
      application.id,
      studentUserId,
      application.submittedAt,
    ),
  });
  return true;
}

export function buildApplicationHistory(target: ApplicationStatus): SeedHistoryStep[] {
  const submitted: SeedHistoryStep = { fromStatus: null, toStatus: ApplicationStatus.SUBMITTED, actorRole: 'STUDENT', reason: 'Synthetic demo application submitted by the student.' };
  const transition = (fromStatus: ApplicationStatus, toStatus: ApplicationStatus, actorRole: 'STUDENT' | 'EMPLOYER', reason: string): SeedHistoryStep => ({ fromStatus, toStatus, actorRole, reason });
  const review = transition(ApplicationStatus.SUBMITTED, ApplicationStatus.REVIEWING, 'EMPLOYER', 'Employer began reviewing the demo application.');
  const shortlist = transition(ApplicationStatus.SUBMITTED, ApplicationStatus.SHORTLISTED, 'EMPLOYER', 'Demo profile meets the initial shortlist criteria.');
  const toInterview = transition(ApplicationStatus.SHORTLISTED, ApplicationStatus.INTERVIEW, 'EMPLOYER', 'Employer proposed an interview for the demo application.');
  const accepted = transition(ApplicationStatus.INTERVIEW, ApplicationStatus.ACCEPTED, 'EMPLOYER', 'Employer recorded a demo hiring outcome after interview.');
  switch (target) {
    case ApplicationStatus.SUBMITTED: return [submitted];
    case ApplicationStatus.REVIEWING: return [submitted, review];
    case ApplicationStatus.SHORTLISTED: return [submitted, shortlist];
    case ApplicationStatus.INTERVIEW: return [submitted, shortlist, toInterview];
    case ApplicationStatus.ACCEPTED: return [submitted, shortlist, toInterview, accepted];
    case ApplicationStatus.REJECTED: return [submitted, transition(ApplicationStatus.SUBMITTED, ApplicationStatus.REJECTED, 'EMPLOYER', 'Employer closed this synthetic demo application after review.')];
    case ApplicationStatus.DECLINED: return [submitted, transition(ApplicationStatus.SUBMITTED, ApplicationStatus.DECLINED, 'EMPLOYER', 'Employer declined this synthetic demo application after review.')];
    case ApplicationStatus.WITHDRAWN: return [submitted, review, transition(ApplicationStatus.REVIEWING, ApplicationStatus.WITHDRAWN, 'STUDENT', 'Student withdrew this synthetic demo application.')];
  }
}

export function applicationStatusTargets(profile: SeedProfile): Record<ApplicationStatus, number> {
  if (profile.name === 'demo') return {
    [ApplicationStatus.SUBMITTED]: 150,
    [ApplicationStatus.REVIEWING]: 120,
    [ApplicationStatus.SHORTLISTED]: 110,
    [ApplicationStatus.INTERVIEW]: 80,
    [ApplicationStatus.ACCEPTED]: 40,
    [ApplicationStatus.REJECTED]: 30,
    [ApplicationStatus.DECLINED]: 30,
    [ApplicationStatus.WITHDRAWN]: 40,
  };
  const total = profile.applications;
  const submitted = Math.floor(total * 0.25);
  const reviewing = Math.floor(total * 0.2);
  const shortlisted = Math.floor(total * 0.2);
  const interview = Math.floor(total * 0.1334);
  const accepted = Math.round(total / 30);
  const declined = Math.floor(total * 0.05);
  const withdrawn = Math.floor(total * 0.05);
  return {
    [ApplicationStatus.SUBMITTED]: submitted,
    [ApplicationStatus.REVIEWING]: reviewing,
    [ApplicationStatus.SHORTLISTED]: shortlisted,
    [ApplicationStatus.INTERVIEW]: interview,
    [ApplicationStatus.ACCEPTED]: accepted,
    [ApplicationStatus.REJECTED]: total - submitted - reviewing - shortlisted - interview - accepted - declined - withdrawn,
    [ApplicationStatus.DECLINED]: declined,
    [ApplicationStatus.WITHDRAWN]: withdrawn,
  };
}

export function interviewFixtureStatus(applicationStatus: ApplicationStatus, ordinal: number): InterviewStatus {
  if (applicationStatus === ApplicationStatus.ACCEPTED) return InterviewStatus.COMPLETED;
  return [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED, InterviewStatus.DECLINED, InterviewStatus.CANCELLED][ordinal % 4]!;
}

function inChunks<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

/** Creates API-consistent demo applications and histories without changing existing workflow state. */
export async function seedExpandedApplications(
  tx: Prisma.TransactionClient,
  profile: SeedProfile,
): Promise<{ applications: number; applicationHistories: number; applicationInterviews: number }> {
  const empty = { applications: 0, applicationHistories: 0, applicationInterviews: 0 };
  if (profile.name === 'minimal') return empty;
  const studentEmails = [
    'student.alex@careermatch.local', 'student.baole@careermatch.local',
    ...Array.from({ length: Math.max(profile.users.student - 2, 0) }, (_, index) => demoEmail('student', index + 3)),
  ];
  const students = await tx.studentProfile.findMany({
    where: { user: { email: { in: studentEmails }, status: 'ACTIVE' } },
    select: { id: true, userId: true, cvs: { where: { deletedAt: null }, select: { id: true }, take: 1 } },
    orderBy: { user: { email: 'asc' } },
  });
  const jobs = await tx.job.findMany({
    where: {
      status: 'PUBLISHED',
      OR: [
        { title: { startsWith: '[DEMO ' } },
        { company: { taxCode: '0312345678' }, title: { in: ['Backend Developer Intern', 'Full-stack Web Developer Trainee'] } },
      ],
    },
    select: {
      id: true,
      company: {
        select: {
          employers: {
            select: { userId: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      },
    },
    orderBy: { title: 'asc' },
  });
  const eligibleJobs = jobs.filter((job) => job.company.employers.length > 0);
  if (!students.length || !eligibleJobs.length) throw new Error('Expanded application seed requires demo students and published jobs with an Employer owner.');

  const statusTargets = applicationStatusTargets(profile);
  const statusCounts = await tx.application.groupBy({ by: ['status'], _count: { _all: true } });
  const counts = new Map(statusCounts.map((item) => [item.status, item._count._all]));
  const existingPairs = await tx.application.findMany({ select: { studentId: true, jobId: true } });
  const pairSet = new Set(existingPairs.map((item) => `${item.studentId}:${item.jobId}`));
  const applicationRows: Prisma.ApplicationCreateManyInput[] = [];
  const historyRows: Prisma.ApplicationStatusHistoryCreateManyInput[] = [];
  const interviewRows: Prisma.InterviewCreateManyInput[] = [];
  const baseDate = Date.UTC(2026, 6, 1);
  let pairCursor = 0;

  for (const status of Object.values(ApplicationStatus)) {
    const missing = Math.max(statusTargets[status] - (counts.get(status) ?? 0), 0);
    let created = 0;
    while (created < missing && pairCursor < students.length * eligibleJobs.length) {
      const student = students[pairCursor % students.length]!;
      const job = eligibleJobs[Math.floor(pairCursor / students.length)]!;
      pairCursor += 1;
      const pairKey = `${student.id}:${job.id}`;
      if (pairSet.has(pairKey)) continue;
      pairSet.add(pairKey);
      const id = stableSeedUuid(`application:${pairKey}`);
      const steps = buildApplicationHistory(status);
      const submittedAt = new Date(baseDate + (applicationRows.length + 1) * 60 * 60 * 1000);
      applicationRows.push({
        id, studentId: student.id, jobId: job.id,
        cvId: student.cvs[0]?.id ?? null,
        status,
        coverLetter: `${DEMO_APPLICATION_COVER_LETTER_PREFIX}${status.toLocaleLowerCase('en-US')} pipeline scenario. The student highlights relevant coursework, portfolio work, and interest in the role.`,
        submittedAt,
      });
      steps.forEach((step, stepIndex) => {
        historyRows.push({
          id: stableSeedUuid(`application-history:${id}:${stepIndex}`),
          applicationId: id,
          fromStatus: step.fromStatus,
          toStatus: step.toStatus,
          reason: step.reason,
          changedById: step.actorRole === 'STUDENT' ? student.userId : job.company.employers[0]!.userId,
          createdAt: new Date(submittedAt.getTime() + stepIndex * 24 * 60 * 60 * 1000),
        });
      });
      if (status === ApplicationStatus.INTERVIEW || status === ApplicationStatus.ACCEPTED) {
        const interviewStatus = interviewFixtureStatus(status, interviewRows.length);
        const scheduledAt = interviewStatus === InterviewStatus.PROPOSED
          ? new Date(Date.UTC(2026, 11, 15 + (interviewRows.length % 10)))
          : interviewStatus === InterviewStatus.ACCEPTED
            ? new Date(Date.UTC(2026, 11, 14, 9 + (interviewRows.length % 8)))
            : status === ApplicationStatus.ACCEPTED
              ? new Date(submittedAt.getTime() + 86400000)
              : new Date(Date.UTC(2026, 9, 1 + (interviewRows.length % 30)));
        interviewRows.push({
          id: stableSeedUuid(`application-interview:${id}`),
          applicationId: id,
          scheduledAt,
          durationMin: 45,
          status: interviewStatus,
          location: interviewStatus === InterviewStatus.ACCEPTED ? 'CareerMatch demo interview room' : null,
          notes: 'Synthetic interview fixture; no meeting invitation was sent.',
        });
      }
      created += 1;
    }
  }

  for (const chunk of inChunks(applicationRows, 250)) await tx.application.createMany({ data: chunk, skipDuplicates: true });
  for (const chunk of inChunks(historyRows, 500)) await tx.applicationStatusHistory.createMany({ data: chunk, skipDuplicates: true });
  for (const chunk of inChunks(interviewRows, 250)) await tx.interview.createMany({ data: chunk, skipDuplicates: true });
  return { applications: applicationRows.length, applicationHistories: historyRows.length, applicationInterviews: interviewRows.length };
}
