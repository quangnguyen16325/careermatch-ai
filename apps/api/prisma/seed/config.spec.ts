import { describe, expect, it } from 'vitest';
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
  demoStudentAccountStatus,
} from './catalog.js';
import { createDemoResumePdf, targetJobCounts } from './career-data.js';
import {
  ApplicationStatus,
  InterviewStatus,
  UserRole,
} from '../../src/generated/prisma/enums.js';
import { canTransitionApplication } from '../../src/recruitment/recruitment-transitions.js';
import {
  applicationStatusTargets,
  buildApplicationHistory,
  interviewFixtureStatus,
} from './applications.js';
import { findApplicationHistoryIssues } from './validation.js';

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
    expect(
      targets[ApplicationStatus.INTERVIEW] +
        targets[ApplicationStatus.ACCEPTED],
    ).toBe(120);
    expect(
      applicationStatusTargets(getSeedProfile('large'))[
        ApplicationStatus.INTERVIEW
      ] +
        applicationStatusTargets(getSeedProfile('large'))[
          ApplicationStatus.ACCEPTED
        ],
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
      'chain: status history transition chain is inconsistent',
    ]);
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
