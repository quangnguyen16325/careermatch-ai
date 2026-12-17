import { describe, expect, it, vi } from 'vitest';
import { assertSeedProfileAllowed, getSeedProfile } from './config.js';
import {
  createSeedRandom,
  demoEmail,
  stableSeedUuid,
  uniqueBy,
} from './helpers.js';
import {
  DEMO_CATEGORIES,
  DEMO_SKILLS,
  buildCareerCategoryCreateData,
  demoStudentAccountStatus,
  selectCareerCategoriesToCreate,
} from './catalog.js';
import {
  buildRemainingJobStatusOrder,
  createDemoResumePdf,
  remainingJobStatusTargets,
  targetJobCounts,
} from './career-data.js';
import {
  ApplicationStatus,
  InterviewStatus,
  UserRole,
} from '../../src/generated/prisma/enums.js';
import { canTransitionApplication } from '../../src/recruitment/recruitment-transitions.js';
import {
  applicationStatusTargets,
  buildApplicationHistory,
  buildInitialSubmissionHistory,
  canRepairInitialSubmissionHistory,
  ensureInitialSubmissionHistory,
  interviewFixtureStatus,
} from './applications.js';
import {
  DEMO_NOTIFICATION_EVENT_PREFIX,
  notificationIdentityKey,
  selectPendingSeedNotifications,
} from './communications-admin.js';
import {
  assertSeedIntegrity,
  findApplicationHistoryIssues,
  seedIntegrityIssues,
  seedManagedApplicationWhere,
} from './validation.js';
import type { Prisma } from '../../src/generated/prisma/client.js';

describe('seed profiles', () => {
  it('defaults to the minimal fixture profile and exposes configured targets', () => {
    expect(getSeedProfile(undefined)).toMatchObject({
      name: 'minimal',
      users: { student: 2 },
    });
    expect(getSeedProfile('demo').applications).toBe(600);
    expect(getSeedProfile('large').users.student).toBe(500);
  });

  it('rejects unknown profiles and blocks expanded profiles in production', () => {
    expect(() => getSeedProfile('huge')).toThrow('Unsupported SEED_PROFILE');
    expect(() =>
      assertSeedProfileAllowed(getSeedProfile('demo'), {
        NODE_ENV: 'production',
      }),
    ).toThrow('Refusing demo seed profile in production');
    expect(() =>
      assertSeedProfileAllowed(getSeedProfile(undefined), {
        NODE_ENV: 'production',
      }),
    ).not.toThrow();
  });
});

describe('Prisma-compatible seed payloads', () => {
  it('creates CareerCategory data without unsupported timestamp fields', () => {
    expect(buildCareerCategoryCreateData('Software Development')).toEqual({
      id: stableSeedUuid('category:Software Development'),
      name: 'Software Development',
      description: 'Software Development roles and career opportunities.',
    });
  });
});

describe('expanded profile totals', () => {
  it('counts baseline CareerCategory fixtures toward the total target', () => {
    const baseline = [
      'Software Development',
      'Artificial Intelligence & Data',
      'Cloud & DevOps',
    ];
    const toCreate = selectCareerCategoriesToCreate(baseline, 12);
    expect(toCreate).toHaveLength(9);
    expect(new Set([...baseline, ...toCreate]).size).toBe(12);
    expect(
      selectCareerCategoriesToCreate([...baseline, ...toCreate], 12),
    ).toEqual([]);
    expect(
      selectCareerCategoriesToCreate([...baseline, ...toCreate], 10),
    ).toEqual([]);
  });

  it('counts baseline Job statuses toward total targets without removing excess rows', () => {
    const profile = getSeedProfile('demo');
    const remaining = remainingJobStatusTargets(profile, {
      PUBLISHED: 2,
      DRAFT: 1,
      PENDING_APPROVAL: 1,
      REJECTED: 2,
    });
    expect(remaining).toEqual({
      PUBLISHED: 98,
      DRAFT: 14,
      PENDING_APPROVAL: 14,
      CLOSED: 15,
      REJECTED: 3,
    });
    expect(buildRemainingJobStatusOrder(remaining)).toHaveLength(144);
    expect(
      buildRemainingJobStatusOrder(
        remainingJobStatusTargets(profile, {
          PUBLISHED: 102,
          DRAFT: 16,
          PENDING_APPROVAL: 16,
          CLOSED: 15,
          REJECTED: 8,
        }),
      ),
    ).toEqual([]);
  });
});

describe('seed notification idempotency', () => {
  it('uses recipient-scoped event keys and skips existing or repeated candidates', () => {
    const existing = [
      {
        id: 'already-read',
        userId: 'student-1',
        eventKey: 'seed:demo:application:app-1:status:SHORTLISTED',
        readAt: new Date('2026-07-04T10:00:00.000Z'),
      },
    ];
    const candidates = [
      {
        id: 'candidate-1',
        userId: 'student-1',
        eventKey: 'seed:demo:application:app-1:status:SHORTLISTED',
      },
      {
        id: 'candidate-2',
        userId: 'student-1',
        eventKey: 'seed:demo:application:app-2:status:SHORTLISTED',
      },
      {
        id: 'candidate-duplicate',
        userId: 'student-1',
        eventKey: 'seed:demo:application:app-2:status:SHORTLISTED',
      },
      {
        id: 'candidate-other-recipient',
        userId: 'student-2',
        eventKey: 'seed:demo:application:app-2:status:SHORTLISTED',
      },
    ];

    expect(DEMO_NOTIFICATION_EVENT_PREFIX).toBe('seed:');
    expect(notificationIdentityKey('student-1', 'event')).not.toBe(
      notificationIdentityKey('student-2', 'event'),
    );
    expect(
      selectPendingSeedNotifications(candidates, existing).map(
        ({ userId, eventKey }) => [userId, eventKey],
      ),
    ).toEqual([
      ['student-1', 'seed:demo:application:app-2:status:SHORTLISTED'],
      ['student-2', 'seed:demo:application:app-2:status:SHORTLISTED'],
    ]);
    expect(existing[0]?.readAt).toEqual(new Date('2026-07-04T10:00:00.000Z'));
  });
});

describe('seed-managed application validation scope', () => {
  it('includes synthetic expanded applications and the two baseline application pairs', () => {
    const where = seedManagedApplicationWhere([
      'student.alex@careermatch.local',
      'student.baole@careermatch.local',
      'student003@careermatch.local',
    ]);
    expect(where).toMatchObject({
      AND: [
        {
          student: {
            user: {
              email: {
                in: [
                  'student.alex@careermatch.local',
                  'student.baole@careermatch.local',
                  'student003@careermatch.local',
                ],
              },
            },
          },
        },
        {
          OR: [
            {
              coverLetter: {
                startsWith: 'Synthetic demo application for the ',
              },
            },
            {
              AND: [
                {
                  student: {
                    user: { email: 'student.alex@careermatch.local' },
                  },
                },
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
                {
                  student: {
                    user: { email: 'student.baole@careermatch.local' },
                  },
                },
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
    });
  });
});

describe('baseline application submission history', () => {
  const submittedAt = new Date('2026-07-01T10:00:00.000Z');

  it('records the API-compatible NULL to SUBMITTED event with a stable identity', () => {
    const first = buildInitialSubmissionHistory(
      'baseline-application',
      'student-user',
      submittedAt,
    );
    expect(first).toMatchObject({
      id: stableSeedUuid('application-history:baseline-application:initial'),
      applicationId: 'baseline-application',
      fromStatus: null,
      toStatus: ApplicationStatus.SUBMITTED,
      changedById: 'student-user',
      createdAt: submittedAt,
    });
    expect(
      buildInitialSubmissionHistory(
        'baseline-application',
        'student-user',
        submittedAt,
      ).id,
    ).toBe(first.id);
  });

  it('repairs only a missing initial event whose current first transition follows submission', () => {
    expect(canRepairInitialSubmissionHistory([], submittedAt)).toBe(true);
    expect(
      canRepairInitialSubmissionHistory(
        [{
          fromStatus: ApplicationStatus.SUBMITTED,
          toStatus: ApplicationStatus.REVIEWING,
          createdAt: submittedAt,
        }],
        submittedAt,
      ),
    ).toBe(true);
    expect(
      canRepairInitialSubmissionHistory(
        [{ fromStatus: null, toStatus: ApplicationStatus.SUBMITTED, createdAt: submittedAt }],
        submittedAt,
      ),
    ).toBe(false);
    expect(
      canRepairInitialSubmissionHistory(
        [{
          fromStatus: ApplicationStatus.REVIEWING,
          toStatus: ApplicationStatus.SHORTLISTED,
          createdAt: new Date(submittedAt.getTime() + 1),
        }],
        submittedAt,
      ),
    ).toBe(false);
    expect(
      canRepairInitialSubmissionHistory(
        [{
          fromStatus: ApplicationStatus.SUBMITTED,
          toStatus: ApplicationStatus.REVIEWING,
          createdAt: new Date(submittedAt.getTime() - 1),
        }],
        submittedAt,
      ),
    ).toBe(false);
    expect(
      canRepairInitialSubmissionHistory(
        [
          {
            fromStatus: ApplicationStatus.REVIEWING,
            toStatus: ApplicationStatus.SHORTLISTED,
            createdAt: submittedAt,
          },
          {
            fromStatus: ApplicationStatus.SUBMITTED,
            toStatus: ApplicationStatus.REVIEWING,
            createdAt: submittedAt,
          },
        ],
        submittedAt,
      ),
    ).toBe(true);
    expect(
      canRepairInitialSubmissionHistory(
        [
          {
            fromStatus: ApplicationStatus.SUBMITTED,
            toStatus: ApplicationStatus.REVIEWING,
            createdAt: submittedAt,
          },
          {
            fromStatus: ApplicationStatus.SUBMITTED,
            toStatus: ApplicationStatus.SHORTLISTED,
            createdAt: submittedAt,
          },
        ],
        submittedAt,
      ),
    ).toBe(false);
  });

  it('does not insert a duplicate initial history row on rerun', async () => {
    const findFirst = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'initial-history' });
    const findMany = vi.fn().mockResolvedValue([]);
    const create = vi.fn();
    const tx = {
      applicationStatusHistory: { findFirst, findMany, create },
    } as unknown as Prisma.TransactionClient;
    const application = { id: 'baseline-application', submittedAt };

    await expect(
      ensureInitialSubmissionHistory(tx, application, 'student-user'),
    ).resolves.toBe(true);
    await expect(
      ensureInitialSubmissionHistory(tx, application, 'student-user'),
    ).resolves.toBe(false);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: buildInitialSubmissionHistory(
        'baseline-application',
        'student-user',
        submittedAt,
      ),
    });
  });

  it('repairs both baseline transition chains and validates them despite tied database order', async () => {
    const timestamp = new Date('2026-12-14T09:03:53.601Z');
    const fixtures = [
      {
        id: 'b6e48404-96a9-44ae-b6d1-e1242fee6cb9',
        studentId: 'alex-user',
        finalStatus: ApplicationStatus.SHORTLISTED,
        submittedAt: timestamp,
        events: [
          {
            fromStatus: ApplicationStatus.REVIEWING,
            toStatus: ApplicationStatus.SHORTLISTED,
          },
          {
            fromStatus: ApplicationStatus.SUBMITTED,
            toStatus: ApplicationStatus.REVIEWING,
          },
        ],
      },
      {
        id: '3ab06107-0046-4b2f-b1c9-5537a94458be',
        studentId: 'bao-user',
        finalStatus: ApplicationStatus.INTERVIEW,
        submittedAt: new Date('2026-12-14T09:03:53.620Z'),
        events: [
          {
            fromStatus: ApplicationStatus.SHORTLISTED,
            toStatus: ApplicationStatus.INTERVIEW,
          },
          {
            fromStatus: ApplicationStatus.SUBMITTED,
            toStatus: ApplicationStatus.SHORTLISTED,
          },
        ],
      },
    ];

    let permutationsChecked = 0;
    for (const fixture of fixtures) {
      const submittedAt = fixture.submittedAt;
      type FixtureHistory = {
        id: string;
        fromStatus: ApplicationStatus | null;
        toStatus: ApplicationStatus;
        createdAt: Date;
      };
      const histories: FixtureHistory[] = fixture.events.map((event, index) => ({
        id:
          fixture.id === 'b6e48404-96a9-44ae-b6d1-e1242fee6cb9'
            ? index === 0
              ? '8ab5a098-0b8a-4128-b345-c4cc4380a494'
              : '3af0a010-d78f-4cdc-abb6-685d51cf05db'
            : index === 0
              ? '53e2dd6d-64d5-49b6-a225-2f929e7aadb8'
              : 'a35bf63f-0f5c-4902-bca9-0f76d8372b20',
        ...event,
        createdAt: timestamp,
      }));
      if (fixture.id === '3ab06107-0046-4b2f-b1c9-5537a94458be') {
        histories.forEach((entry) => {
          entry.createdAt = fixture.submittedAt;
        });
      }
      const originalHistory = histories.map((entry) => ({ ...entry }));
      const originalStatus = fixture.finalStatus;
      const findFirst = vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        where.fromStatus === null
          ? histories.find(
              (entry) =>
                entry.fromStatus === null &&
                entry.toStatus === ApplicationStatus.SUBMITTED,
            ) ?? null
          : null,
      );
      const findMany = vi.fn(async () => [...histories]);
      const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        histories.push(data as FixtureHistory);
      });
      const tx = {
        applicationStatusHistory: { findFirst, findMany, create },
      } as unknown as Prisma.TransactionClient;

      await expect(
        ensureInitialSubmissionHistory(
          tx,
          { id: fixture.id, submittedAt },
          fixture.studentId,
        ),
      ).resolves.toBe(true);
      await expect(
        ensureInitialSubmissionHistory(
          tx,
          { id: fixture.id, submittedAt },
          fixture.studentId,
        ),
      ).resolves.toBe(false);

      const permutations = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2],
        [1, 2, 0], [2, 0, 1], [2, 1, 0],
      ];
      for (const permutation of permutations) {
        const orderedHistory = permutation.map((index) => ({ ...histories[index]! }));
        expect(
          findApplicationHistoryIssues([
            { id: fixture.id, status: fixture.finalStatus, history: orderedHistory },
          ]),
        ).toEqual([]);
        permutationsChecked += 1;
      }

      expect(histories).toHaveLength(3);
      expect(histories.filter((entry) => entry.fromStatus === null)).toHaveLength(1);
      expect(
        histories.find((entry) => entry.fromStatus === null)?.toStatus,
      ).toBe(ApplicationStatus.SUBMITTED);
      expect(histories.filter((entry) => entry.fromStatus !== null)).toEqual(
        originalHistory,
      );
      expect(fixture.finalStatus).toBe(originalStatus);
      expect(
        histories.find((entry) => entry.fromStatus === null)?.id,
      ).toBe(
        buildInitialSubmissionHistory(fixture.id, fixture.studentId, submittedAt).id,
      );
    }
    expect(permutationsChecked).toBe(12);
  });

  it('rejects ambiguous timestamp-tied chains instead of guessing an order', () => {
    const at = new Date('2026-12-14T09:03:53.601Z');
    expect(
      findApplicationHistoryIssues([
        {
          id: 'ambiguous',
          status: ApplicationStatus.SHORTLISTED,
          history: [
            { fromStatus: null, toStatus: ApplicationStatus.SUBMITTED, createdAt: at },
            { fromStatus: ApplicationStatus.SUBMITTED, toStatus: ApplicationStatus.REVIEWING, createdAt: at },
            { fromStatus: ApplicationStatus.SUBMITTED, toStatus: ApplicationStatus.SHORTLISTED, createdAt: at },
          ],
        },
      ]),
    ).toContain('ambiguous: status history transition chain is inconsistent');
  });
});

describe('seed integrity failure handling', () => {
  const validChecks = {
    seedManagedApplicationsChecked: 600,
    applicationHistoryIssues: [],
    demoJobsWithoutActiveEmployer: 0,
    interviewApplicationsWithoutInterview: 0,
    acceptedApplicationsWithoutInterview: 0,
  };

  it('allows clean integrity checks and fails with actionable details for violations', () => {
    expect(seedIntegrityIssues({ checks: validChecks })).toEqual([]);
    expect(() => assertSeedIntegrity({ checks: validChecks })).not.toThrow();

    const invalidChecks = {
      ...validChecks,
      applicationHistoryIssues: ['app-1: missing status history'],
      interviewApplicationsWithoutInterview: 1,
    };
    expect(seedIntegrityIssues({ checks: invalidChecks })).toEqual([
      'app-1: missing status history',
      '1 INTERVIEW applications have no interview',
    ]);
    expect(() => assertSeedIntegrity({ checks: invalidChecks })).toThrow(
      'Seed integrity validation failed:',
    );
  });
});

describe('deterministic seed helpers', () => {
  it('provides enough unique catalog fixtures for both expanded profiles', () => {
    expect(DEMO_CATEGORIES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(DEMO_CATEGORIES).size).toBe(DEMO_CATEGORIES.length);
    expect(DEMO_SKILLS.length).toBeGreaterThanOrEqual(200);
    expect(
      new Set(DEMO_SKILLS.map((skill) => skill.toLocaleLowerCase('en-US')))
        .size,
    ).toBe(DEMO_SKILLS.length);
  });

  it('creates varied but verification-consistent demo student account states', () => {
    expect(demoStudentAccountStatus(17)).toBe('PENDING_VERIFICATION');
    expect(demoStudentAccountStatus(29)).toBe('SUSPENDED');
    expect(demoStudentAccountStatus(18)).toBe('ACTIVE');
  });

  it('builds repeatable PDF fixtures and planned job state distributions', () => {
    const first = createDemoResumePdf('Demo Candidate', 'Frontend Developer');
    expect(first.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4');
    expect(createDemoResumePdf('Demo Candidate', 'Frontend Developer')).toEqual(
      first,
    );
    expect(targetJobCounts(getSeedProfile('demo'))).toEqual({
      PUBLISHED: 100,
      DRAFT: 15,
      PENDING_APPROVAL: 15,
      CLOSED: 15,
      REJECTED: 5,
    });
    expect(
      Object.values(targetJobCounts(getSeedProfile('large'))).reduce(
        (sum, count) => sum + count,
        0,
      ),
    ).toBe(500);
  });

  it('builds legal, actor-consistent histories for every application lane', () => {
    const statuses = Object.values(ApplicationStatus);
    for (const status of statuses) {
      const history = buildApplicationHistory(status);
      expect(history.at(-1)?.toStatus).toBe(status);
      expect(history[0]).toMatchObject({
        fromStatus: null,
        toStatus: ApplicationStatus.SUBMITTED,
        actorRole: 'STUDENT',
      });
      for (const step of history.slice(1)) {
        expect(step.fromStatus).not.toBeNull();
        const role =
          step.actorRole === 'STUDENT' ? UserRole.STUDENT : UserRole.EMPLOYER;
        expect(
          canTransitionApplication(step.fromStatus!, step.toStatus, role),
        ).toBe(true);
      }
    }
  });

  it('plans the demo application count and interview lane consistently', () => {
    const targets = applicationStatusTargets(getSeedProfile('demo'));
    expect(Object.values(targets).reduce((sum, count) => sum + count, 0)).toBe(
      600,
    );
    expect(targets[ApplicationStatus.DECLINED]).toBe(30);
    expect(
      targets[ApplicationStatus.INTERVIEW] +
        targets[ApplicationStatus.ACCEPTED],
    ).toBe(120);
    const largeTargets = applicationStatusTargets(getSeedProfile('large'));
    expect(Object.values(largeTargets).reduce((sum, count) => sum + count, 0)).toBe(
      getSeedProfile('large').applications,
    );
    expect(largeTargets[ApplicationStatus.DECLINED]).toBe(150);
    expect(
      largeTargets[ApplicationStatus.INTERVIEW] +
        largeTargets[ApplicationStatus.ACCEPTED],
    ).toBe(500);
  });

  it('uses only supported interview states for the demo schedule and hiring outcomes', () => {
    const interviewStates = Array.from({ length: 4 }, (_, index) =>
      interviewFixtureStatus(ApplicationStatus.INTERVIEW, index),
    );
    expect(new Set(interviewStates)).toEqual(
      new Set([
        InterviewStatus.PROPOSED,
        InterviewStatus.ACCEPTED,
        InterviewStatus.DECLINED,
        InterviewStatus.CANCELLED,
      ]),
    );
    expect(interviewFixtureStatus(ApplicationStatus.ACCEPTED, 0)).toBe(
      InterviewStatus.COMPLETED,
    );
  });

  it('reports missing, mismatched, and out-of-order application histories', () => {
    const at = new Date('2026-01-01T00:00:00.000Z');
    expect(
      findApplicationHistoryIssues([
        {
          id: 'valid',
          status: ApplicationStatus.SUBMITTED,
          history: [
            {
              fromStatus: null,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
          ],
        },
        { id: 'missing', status: ApplicationStatus.SUBMITTED, history: [] },
        {
          id: 'mismatch',
          status: ApplicationStatus.REJECTED,
          history: [
            {
              fromStatus: null,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
          ],
        },
        {
          id: 'order',
          status: ApplicationStatus.REVIEWING,
          history: [
            {
              fromStatus: null,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
            {
              fromStatus: ApplicationStatus.SUBMITTED,
              toStatus: ApplicationStatus.REVIEWING,
              createdAt: new Date(at.getTime() - 1000),
            },
          ],
        },
        {
          id: 'first-from',
          status: ApplicationStatus.SUBMITTED,
          history: [
            {
              fromStatus: ApplicationStatus.REVIEWING,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
          ],
        },
        {
          id: 'first-target',
          status: ApplicationStatus.REVIEWING,
          history: [
            {
              fromStatus: null,
              toStatus: ApplicationStatus.REVIEWING,
              createdAt: at,
            },
          ],
        },
        {
          id: 'chain',
          status: ApplicationStatus.REVIEWING,
          history: [
            {
              fromStatus: null,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
            {
              fromStatus: ApplicationStatus.SHORTLISTED,
              toStatus: ApplicationStatus.REVIEWING,
              createdAt: new Date(at.getTime() + 1000),
            },
          ],
        },
      ]),
    ).toEqual([
      'missing: missing status history',
      'mismatch: latest history status differs from application status',
      'order: status history timestamps are out of order',
      'first-from: first status history entry must have no previous status',
      'first-target: first status history entry must submit the application',
      'chain: status history transition chain is inconsistent',
    ]);
  });

  it('orders a tied initial submission before baseline transitions without masking time errors', () => {
    const at = new Date('2026-01-01T00:00:00.000Z');
    expect(
      findApplicationHistoryIssues([
        {
          id: 'baseline-tied',
          status: ApplicationStatus.SHORTLISTED,
          history: [
            {
              fromStatus: ApplicationStatus.SUBMITTED,
              toStatus: ApplicationStatus.SHORTLISTED,
              createdAt: at,
            },
            {
              fromStatus: null,
              toStatus: ApplicationStatus.SUBMITTED,
              createdAt: at,
            },
          ],
        },
      ]),
    ).toEqual([]);
  });

  it('generates stable valid UUIDs independent of invocation order', () => {
    const uuid = stableSeedUuid('student:001');
    expect(uuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(stableSeedUuid('student:001')).toBe(uuid);
    expect(stableSeedUuid('student:002')).not.toBe(uuid);
  });

  it('repeats deterministic sequences and generates unique demo identities', () => {
    const first = createSeedRandom(42);
    const second = createSeedRandom(42);
    expect(Array.from({ length: 8 }, first)).toEqual(
      Array.from({ length: 8 }, second),
    );
    const emails = Array.from({ length: 100 }, (_, index) =>
      demoEmail('student', index + 1),
    );
    expect(new Set(emails).size).toBe(100);
    expect(demoEmail('admin', 2)).toBe('admin002@careermatch.local');
    expect(() => demoEmail('student', 0)).toThrow();
  });

  it('keeps the first record for each stable key', () => {
    expect(
      uniqueBy(
        [
          { id: 'x', value: 1 },
          { id: 'x', value: 2 },
          { id: 'y', value: 3 },
        ],
        (item) => item.id,
      ),
    ).toEqual([
      { id: 'x', value: 1 },
      { id: 'y', value: 3 },
    ]);
  });
});
