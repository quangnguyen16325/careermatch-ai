import { describe, expect, it } from 'vitest';
import { assertSeedProfileAllowed, getSeedProfile } from './config.js';
import { createSeedRandom, demoEmail, stableSeedUuid, uniqueBy } from './helpers.js';
import { DEMO_CATEGORIES, DEMO_SKILLS } from './catalog.js';
import { createDemoResumePdf, targetJobCounts } from './career-data.js';

describe('seed profiles', () => {
  it('defaults to the minimal fixture profile and exposes configured targets', () => {
    expect(getSeedProfile(undefined)).toMatchObject({ name: 'minimal', users: { student: 2 } });
    expect(getSeedProfile('demo').applications).toBe(600);
    expect(getSeedProfile('large').users.student).toBe(500);
  });

  it('rejects unknown profiles and blocks expanded profiles in production', () => {
    expect(() => getSeedProfile('huge')).toThrow('Unsupported SEED_PROFILE');
    expect(() => assertSeedProfileAllowed(getSeedProfile('demo'), { NODE_ENV: 'production' }))
      .toThrow('Refusing demo seed profile in production');
    expect(() => assertSeedProfileAllowed(getSeedProfile(undefined), { NODE_ENV: 'production' })).not.toThrow();
  });
});

describe('deterministic seed helpers', () => {
  it('provides enough unique catalog fixtures for both expanded profiles', () => {
    expect(DEMO_CATEGORIES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(DEMO_CATEGORIES).size).toBe(DEMO_CATEGORIES.length);
    expect(DEMO_SKILLS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(DEMO_SKILLS.map((skill) => skill.toLocaleLowerCase('en-US'))).size).toBe(DEMO_SKILLS.length);
  });

  it('builds repeatable PDF fixtures and planned job state distributions', () => {
    const first = createDemoResumePdf('Demo Candidate', 'Frontend Developer');
    expect(first.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4');
    expect(createDemoResumePdf('Demo Candidate', 'Frontend Developer')).toEqual(first);
    expect(targetJobCounts(getSeedProfile('demo'))).toEqual({ PUBLISHED: 100, DRAFT: 15, PENDING_APPROVAL: 15, CLOSED: 15, REJECTED: 5 });
    expect(Object.values(targetJobCounts(getSeedProfile('large'))).reduce((sum, count) => sum + count, 0)).toBe(500);
  });

  it('generates stable valid UUIDs independent of invocation order', () => {
    const uuid = stableSeedUuid('student:001');
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(stableSeedUuid('student:001')).toBe(uuid);
    expect(stableSeedUuid('student:002')).not.toBe(uuid);
  });

  it('repeats deterministic sequences and generates unique demo identities', () => {
    const first = createSeedRandom(42);
    const second = createSeedRandom(42);
    expect(Array.from({ length: 8 }, first)).toEqual(Array.from({ length: 8 }, second));
    const emails = Array.from({ length: 100 }, (_, index) => demoEmail('student', index + 1));
    expect(new Set(emails).size).toBe(100);
    expect(demoEmail('admin', 2)).toBe('admin002@careermatch.local');
    expect(() => demoEmail('student', 0)).toThrow();
  });

  it('keeps the first record for each stable key', () => {
    expect(uniqueBy([{ id: 'x', value: 1 }, { id: 'x', value: 2 }, { id: 'y', value: 3 }], (item) => item.id))
      .toEqual([{ id: 'x', value: 1 }, { id: 'y', value: 3 }]);
  });
});
