export type SeedProfileName = 'minimal' | 'demo' | 'large';

export type SeedProfile = {
  readonly name: SeedProfileName;
  readonly users: { readonly admin: number; readonly student: number; readonly employer: number };
  readonly companies: number;
  readonly categories: number;
  readonly skills: number;
  readonly jobs: number;
  readonly applications: number;
  readonly interviews: number;
};

/** Counts describe profile targets; the minimal profile preserves legacy CI fixtures. */
export const SEED_PROFILES: Record<SeedProfileName, SeedProfile> = {
  minimal: {
    name: 'minimal',
    users: { admin: 1, student: 2, employer: 2 },
    companies: 2,
    categories: 3,
    skills: 16,
    jobs: 4,
    applications: 2,
    interviews: 1,
  },
  demo: {
    name: 'demo',
    users: { admin: 3, student: 100, employer: 30 },
    companies: 25,
    categories: 12,
    skills: 100,
    jobs: 150,
    applications: 600,
    interviews: 120,
  },
  large: {
    name: 'large',
    users: { admin: 5, student: 500, employer: 100 },
    companies: 80,
    categories: 20,
    skills: 200,
    jobs: 500,
    applications: 3000,
    interviews: 500,
  },
};

export function getSeedProfile(value: string | undefined): SeedProfile {
  const name = (value || 'minimal').toLowerCase();
  if (name !== 'minimal' && name !== 'demo' && name !== 'large') {
    throw new Error(`Unsupported SEED_PROFILE "${value}". Use minimal, demo, or large.`);
  }
  return SEED_PROFILES[name];
}

export function assertSeedProfileAllowed(
  profile: SeedProfile,
  environment: { NODE_ENV?: string; APP_ENV?: string },
): void {
  if (
    profile.name !== 'minimal' &&
    (environment.NODE_ENV === 'production' || environment.APP_ENV === 'production')
  ) {
    throw new Error(`Refusing ${profile.name} seed profile in production.`);
  }
}
