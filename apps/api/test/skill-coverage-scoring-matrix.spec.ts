import { describe, it, expect } from 'vitest';

export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export interface StudentSkillInput {
  skillId: string;
  name: string;
  level: SkillLevel;
}

export interface JobSkillRequirement {
  skillId: string;
  name: string;
  isRequired: boolean;
}

export type RecommendationTier = 'STRONG_MATCH' | 'GOOD_FIT' | 'POTENTIAL_GAP';

export interface SkillCoverageResult {
  score: number;
  tier: RecommendationTier;
  matchedSkills: Array<{
    skillId: string;
    name: string;
    level: SkillLevel;
    weight: number;
    contribution: number;
  }>;
  missingRequiredSkills: Array<{ skillId: string; name: string }>;
  missingOptionalSkills: Array<{ skillId: string; name: string }>;
  explanation: string;
}

const LEVEL_MULTIPLIERS: Record<SkillLevel, number> = {
  BEGINNER: 0.7,
  INTERMEDIATE: 0.9,
  ADVANCED: 1.0,
  EXPERT: 1.0,
};

export function calculateSkillCoverage(
  studentSkills: StudentSkillInput[],
  jobSkills: JobSkillRequirement[],
): SkillCoverageResult {
  if (jobSkills.length === 0) {
    return {
      score: 1.0,
      tier: 'STRONG_MATCH',
      matchedSkills: [],
      missingRequiredSkills: [],
      missingOptionalSkills: [],
      explanation: 'No technical skill prerequisites specified for this role.',
    };
  }

  const studentSkillMap = new Map<string, StudentSkillInput>();
  for (const s of studentSkills) {
    studentSkillMap.set(s.skillId.toLowerCase(), s);
    studentSkillMap.set(s.name.toLowerCase().trim(), s);
  }

  let totalWeight = 0;
  let earnedContribution = 0;

  const matchedSkills: SkillCoverageResult['matchedSkills'] = [];
  const missingRequiredSkills: SkillCoverageResult['missingRequiredSkills'] = [];
  const missingOptionalSkills: SkillCoverageResult['missingOptionalSkills'] = [];

  for (const req of jobSkills) {
    const weight = req.isRequired ? 2.0 : 1.0;
    totalWeight += weight;

    const matched =
      studentSkillMap.get(req.skillId.toLowerCase()) ||
      studentSkillMap.get(req.name.toLowerCase().trim());

    if (matched) {
      const multiplier = LEVEL_MULTIPLIERS[matched.level] ?? 1.0;
      const contribution = weight * multiplier;
      earnedContribution += contribution;
      matchedSkills.push({
        skillId: req.skillId,
        name: req.name,
        level: matched.level,
        weight,
        contribution: Math.round(contribution * 100) / 100,
      });
    } else {
      if (req.isRequired) {
        missingRequiredSkills.push({ skillId: req.skillId, name: req.name });
      } else {
        missingOptionalSkills.push({ skillId: req.skillId, name: req.name });
      }
    }
  }

  const rawScore = totalWeight > 0 ? earnedContribution / totalWeight : 1.0;
  const score = Math.round(Math.min(1.0, Math.max(0.0, rawScore)) * 100) / 100;

  let tier: RecommendationTier;
  if (score >= 0.8) {
    tier = 'STRONG_MATCH';
  } else if (score >= 0.6) {
    tier = 'GOOD_FIT';
  } else {
    tier = 'POTENTIAL_GAP';
  }

  const requiredCount = jobSkills.filter((j) => j.isRequired).length;
  const matchedReqCount = matchedSkills.filter((m) => m.weight === 2.0).length;

  let explanation: string;
  if (tier === 'STRONG_MATCH') {
    explanation = `Outstanding fit! You meet ${matchedReqCount} of ${requiredCount} required skills.`;
  } else if (tier === 'GOOD_FIT') {
    const missingNames = missingRequiredSkills.map((s) => s.name).join(', ');
    explanation = missingNames
      ? `Promising fit! You have key foundational skills, but lack: ${missingNames}.`
      : `Promising fit! Solid skill coverage across key role competencies.`;
  } else {
    const missingNames = missingRequiredSkills.map((s) => s.name).join(', ');
    explanation = missingNames
      ? `Skill gap detected. Priority skills to acquire: ${missingNames}.`
      : `Skill gap detected across role prerequisites.`;
  }

  return {
    score,
    tier,
    matchedSkills,
    missingRequiredSkills,
    missingOptionalSkills,
    explanation,
  };
}

describe('Candidate Rule-Based Skill Coverage Scoring Engine (Task #107, #109, #30)', () => {
  it('evaluates perfect 100% match when all required and optional skills exist at advanced level', () => {
    const studentSkills: StudentSkillInput[] = [
      { skillId: 's-ts', name: 'TypeScript', level: 'ADVANCED' },
      { skillId: 's-nest', name: 'NestJS', level: 'ADVANCED' },
      { skillId: 's-pg', name: 'PostgreSQL', level: 'ADVANCED' },
    ];

    const jobSkills: JobSkillRequirement[] = [
      { skillId: 's-ts', name: 'TypeScript', isRequired: true },
      { skillId: 's-nest', name: 'NestJS', isRequired: true },
      { skillId: 's-pg', name: 'PostgreSQL', isRequired: false },
    ];

    const result = calculateSkillCoverage(studentSkills, jobSkills);
    expect(result.score).toBe(1.0);
    expect(result.tier).toBe('STRONG_MATCH');
    expect(result.matchedSkills).toHaveLength(3);
    expect(result.missingRequiredSkills).toHaveLength(0);
    expect(result.missingOptionalSkills).toHaveLength(0);
    expect(result.explanation).toContain('Outstanding fit!');
  });

  it('weights required skills (2.0) twice as heavily as optional skills (1.0)', () => {
    // 1 required (weight 2), 1 optional (weight 1) -> total 3
    // Candidate has only the required skill at Advanced (multiplier 1.0) -> contribution 2.0 / 3.0 = 0.67
    const studentSkills: StudentSkillInput[] = [
      { skillId: 's-ts', name: 'TypeScript', level: 'ADVANCED' },
    ];

    const jobSkills: JobSkillRequirement[] = [
      { skillId: 's-ts', name: 'TypeScript', isRequired: true },
      { skillId: 's-docker', name: 'Docker', isRequired: false },
    ];

    const result = calculateSkillCoverage(studentSkills, jobSkills);
    expect(result.score).toBe(0.67);
    expect(result.tier).toBe('GOOD_FIT');
    expect(result.missingRequiredSkills).toHaveLength(0);
    expect(result.missingOptionalSkills).toHaveLength(1);
    expect(result.missingOptionalSkills[0]?.name).toBe('Docker');
  });

  it('applies proficiency multipliers correctly for BEGINNER (0.7) and INTERMEDIATE (0.9)', () => {
    // 1 required skill (weight 2.0).
    // Candidate has it at BEGINNER -> 2.0 * 0.7 = 1.4 / 2.0 = 0.70
    const studentSkillsBeginner: StudentSkillInput[] = [
      { skillId: 's-react', name: 'React', level: 'BEGINNER' },
    ];
    const jobSkills: JobSkillRequirement[] = [
      { skillId: 's-react', name: 'React', isRequired: true },
    ];

    const resultBeginner = calculateSkillCoverage(studentSkillsBeginner, jobSkills);
    expect(resultBeginner.score).toBe(0.7);
    expect(resultBeginner.tier).toBe('GOOD_FIT');

    // Candidate has it at INTERMEDIATE -> 2.0 * 0.9 = 1.8 / 2.0 = 0.90
    const studentSkillsIntermediate: StudentSkillInput[] = [
      { skillId: 's-react', name: 'React', level: 'INTERMEDIATE' },
    ];
    const resultIntermediate = calculateSkillCoverage(studentSkillsIntermediate, jobSkills);
    expect(resultIntermediate.score).toBe(0.9);
    expect(resultIntermediate.tier).toBe('STRONG_MATCH');
  });

  it('caps EXPERT proficiency contribution at 1.0 to prevent score inflation', () => {
    const studentSkills: StudentSkillInput[] = [
      { skillId: 's-py', name: 'Python', level: 'EXPERT' },
    ];
    const jobSkills: JobSkillRequirement[] = [
      { skillId: 's-py', name: 'Python', isRequired: true },
    ];

    const result = calculateSkillCoverage(studentSkills, jobSkills);
    expect(result.score).toBe(1.0);
    expect(result.matchedSkills[0]?.contribution).toBe(2.0);
  });

  it('handles zero job skills gracefully without division by zero', () => {
    const studentSkills: StudentSkillInput[] = [
      { skillId: 's-go', name: 'Go', level: 'ADVANCED' },
    ];
    const result = calculateSkillCoverage(studentSkills, []);

    expect(result.score).toBe(1.0);
    expect(result.tier).toBe('STRONG_MATCH');
    expect(result.explanation).toContain('No technical skill prerequisites');
  });

  it('identifies missing required skills and generates actionable gap feedback', () => {
    const studentSkills: StudentSkillInput[] = [
      { skillId: 's-css', name: 'CSS', level: 'ADVANCED' },
    ];
    const jobSkills: JobSkillRequirement[] = [
      { skillId: 's-k8s', name: 'Kubernetes', isRequired: true },
      { skillId: 's-aws', name: 'AWS', isRequired: true },
      { skillId: 's-css', name: 'CSS', isRequired: false },
    ];

    // Total weight = 2 + 2 + 1 = 5. Earned = 1. Score = 1/5 = 0.20
    const result = calculateSkillCoverage(studentSkills, jobSkills);
    expect(result.score).toBe(0.2);
    expect(result.tier).toBe('POTENTIAL_GAP');
    expect(result.missingRequiredSkills.map((s) => s.name)).toEqual(['Kubernetes', 'AWS']);
    expect(result.explanation).toContain('Priority skills to acquire: Kubernetes, AWS');
  });

  it('supports case-insensitive name fallback resolution when skill IDs vary across systems', () => {
    const studentSkills: StudentSkillInput[] = [
      { skillId: 'local-id-1', name: '  PostgreSQL  ', level: 'ADVANCED' },
    ];
    const jobSkills: JobSkillRequirement[] = [
      { skillId: 'remote-catalog-99', name: 'postgresql', isRequired: true },
    ];

    const result = calculateSkillCoverage(studentSkills, jobSkills);
    expect(result.score).toBe(1.0);
    expect(result.matchedSkills).toHaveLength(1);
  });
});
