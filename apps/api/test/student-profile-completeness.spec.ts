import { describe, it, expect } from 'vitest';

export type ProfileStrengthTier = 'INCOMPLETE' | 'BASIC' | 'COMPLETE' | 'ALL_STAR';

export interface StudentProfileData {
  fullName?: string | null;
  headline?: string | null;
  location?: string | null;
  graduationYear?: number | null;
  biography?: string | null;
  careerGoal?: string | null;
  education?: Array<{ institution?: string; degree?: string }> | null;
  experience?: Array<{ title?: string; company?: string }> | null;
  projects?: Array<{ name?: string; description?: string }> | null;
  skills?: Array<{ skillId: string; name?: string }> | null;
}

export interface ProfileCompletenessResult {
  score: number;
  tier: ProfileStrengthTier;
  breakdown: {
    identityBasics: number;
    narrative: number;
    education: number;
    experienceProjects: number;
    skills: number;
  };
  actionableRecommendations: string[];
}

function isValidText(text: string | null | undefined, minLength = 1): boolean {
  return typeof text === 'string' && text.trim().length >= minLength;
}

export function calculateProfileCompleteness(
  profile: StudentProfileData,
): ProfileCompletenessResult {
  let identityBasics = 0;
  if (isValidText(profile.fullName)) identityBasics += 5;
  if (isValidText(profile.headline)) identityBasics += 5;
  if (isValidText(profile.location)) identityBasics += 5;
  if (profile.graduationYear && profile.graduationYear >= 1970 && profile.graduationYear <= 2100) {
    identityBasics += 5;
  }

  let narrative = 0;
  if (isValidText(profile.biography, 20)) narrative += 10;
  if (isValidText(profile.careerGoal, 20)) narrative += 10;

  let education = 0;
  if (Array.isArray(profile.education) && profile.education.length > 0) {
    const hasValidEntry = profile.education.some(
      (e) => isValidText(e.institution) && isValidText(e.degree),
    );
    if (hasValidEntry) education = 20;
  }

  let experienceProjects = 0;
  const hasValidExp =
    Array.isArray(profile.experience) &&
    profile.experience.some((e) => isValidText(e.title) && isValidText(e.company));
  const hasValidProj =
    Array.isArray(profile.projects) &&
    profile.projects.some((p) => isValidText(p.name));
  if (hasValidExp || hasValidProj) {
    experienceProjects = 20;
  }

  let skills = 0;
  const skillCount = Array.isArray(profile.skills) ? profile.skills.length : 0;
  if (skillCount >= 3) {
    skills = 20;
  } else if (skillCount === 2) {
    skills = 14;
  } else if (skillCount === 1) {
    skills = 7;
  }

  const score = identityBasics + narrative + education + experienceProjects + skills;

  let tier: ProfileStrengthTier;
  if (score >= 100) {
    tier = 'ALL_STAR';
  } else if (score >= 80) {
    tier = 'COMPLETE';
  } else if (score >= 50) {
    tier = 'BASIC';
  } else {
    tier = 'INCOMPLETE';
  }

  const recommendations: string[] = [];
  if (skills < 20) {
    recommendations.push('Add at least 3 skills to unlock automated job matching (+20%)');
  }
  if (education === 0) {
    recommendations.push('Add your academic institution and degree (+20%)');
  }
  if (experienceProjects === 0) {
    recommendations.push(
      'Highlight your internships, course projects, or student club work (+20%)',
    );
  }
  if (narrative < 20) {
    recommendations.push('Add detailed biography and career ambitions (+10% to +20%)');
  }
  if (identityBasics < 20) {
    recommendations.push('Complete your headline, location, and graduation year (+5% each)');
  }

  return {
    score,
    tier,
    breakdown: {
      identityBasics,
      narrative,
      education,
      experienceProjects,
      skills,
    },
    actionableRecommendations: recommendations,
  };
}

describe('Student Profile Completeness Scoring & Tiering Engine (Task #54, #55, #30)', () => {
  it('awards 0 points and returns INCOMPLETE tier with full recommendations for blank profile', () => {
    const blankProfile: StudentProfileData = {};
    const result = calculateProfileCompleteness(blankProfile);

    expect(result.score).toBe(0);
    expect(result.tier).toBe('INCOMPLETE');
    expect(result.breakdown).toEqual({
      identityBasics: 0,
      narrative: 0,
      education: 0,
      experienceProjects: 0,
      skills: 0,
    });
    expect(result.actionableRecommendations).toHaveLength(5);
  });

  it('correctly scores identity basics fields and rejects whitespace-only values', () => {
    const profileWithWhitespaces: StudentProfileData = {
      fullName: '  Alice Nguyen  ',
      headline: '   ', // Invalid whitespace
      location: 'Ho Chi Minh City',
      graduationYear: 2026,
    };

    const result = calculateProfileCompleteness(profileWithWhitespaces);
    // 3 valid fields = 15 points
    expect(result.breakdown.identityBasics).toBe(15);
    expect(result.score).toBe(15);
    expect(result.tier).toBe('INCOMPLETE');
  });

  it('requires minimum 20 characters for narrative fields to prevent gaming with trivial text', () => {
    const shortNarrative: StudentProfileData = {
      biography: 'Short text', // < 20 chars
      careerGoal: 'Become a senior backend engineer in cloud native tech', // >= 20 chars
    };

    const result = calculateProfileCompleteness(shortNarrative);
    expect(result.breakdown.narrative).toBe(10);
  });

  it('awards 20 points if either work experience or portfolio project is present', () => {
    const projectOnly: StudentProfileData = {
      projects: [{ name: 'CareerMatch Platform', description: 'AI recruitment platform' }],
    };
    expect(calculateProfileCompleteness(projectOnly).breakdown.experienceProjects).toBe(20);

    const experienceOnly: StudentProfileData = {
      experience: [{ title: 'Software Engineering Intern', company: 'TechCorp' }],
    };
    expect(calculateProfileCompleteness(experienceOnly).breakdown.experienceProjects).toBe(20);
  });

  it('scales skill points incrementally: 1 skill (7), 2 skills (14), 3+ skills (20)', () => {
    expect(
      calculateProfileCompleteness({ skills: [{ skillId: 's1' }] }).breakdown.skills,
    ).toBe(7);

    expect(
      calculateProfileCompleteness({ skills: [{ skillId: 's1' }, { skillId: 's2' }] })
        .breakdown.skills,
    ).toBe(14);

    expect(
      calculateProfileCompleteness({
        skills: [{ skillId: 's1' }, { skillId: 's2' }, { skillId: 's3' }, { skillId: 's4' }],
      }).breakdown.skills,
    ).toBe(20);
  });

  it('awards 100 points, ALL_STAR tier, and zero pending recommendations for comprehensive profile', () => {
    const fullProfile: StudentProfileData = {
      fullName: 'Nguyen Van A',
      headline: 'Aspiring Full Stack Engineer',
      location: 'Da Nang, Vietnam',
      graduationYear: 2026,
      biography: 'Passionate computer science student with a strong focus on distributed systems.',
      careerGoal: 'To build scalable cloud platforms and lead technical backend architecture.',
      education: [
        {
          institution: 'Danang University of Science and Technology',
          degree: 'Bachelor of Computer Science',
        },
      ],
      experience: [
        {
          title: 'Backend Intern',
          company: 'Acme Solutions',
        },
      ],
      projects: [
        {
          name: 'Microservices Portfolio',
          description: 'High throughput event broker with Kafka',
        },
      ],
      skills: [
        { skillId: 's-ts', name: 'TypeScript' },
        { skillId: 's-nest', name: 'NestJS' },
        { skillId: 's-pg', name: 'PostgreSQL' },
      ],
    };

    const result = calculateProfileCompleteness(fullProfile);
    expect(result.score).toBe(100);
    expect(result.tier).toBe('ALL_STAR');
    expect(result.actionableRecommendations).toEqual([]);
  });
});
