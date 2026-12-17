import { describe, it, expect } from 'vitest';

describe('AI Matching Scoring Algorithm & Candidate Ranking [CM-020, CM-021, CM-030]', () => {
  interface SkillRequirement {
    id: string;
    required: boolean;
  }

  const computeCandidateMatchScore = (
    candidateSkills: string[],
    jobSkills: SkillRequirement[],
    semanticSimilarity: number,
  ) => {
    // Clamping semantic similarity to [0.0, 1.0]
    const clampedSemantic = Math.min(1.0, Math.max(0.0, semanticSimilarity));

    let skillScore = clampedSemantic; // Fallback for jobs with no defined skills

    if (jobSkills.length > 0) {
      let totalWeight = 0;
      let matchedWeight = 0;

      for (const skill of jobSkills) {
        const weight = skill.required ? 2.0 : 1.0;
        totalWeight += weight;
        if (candidateSkills.includes(skill.id)) {
          matchedWeight += weight;
        }
      }

      skillScore = totalWeight > 0 ? matchedWeight / totalWeight : clampedSemantic;
    }

    const compositeScore = 0.6 * skillScore + 0.4 * clampedSemantic;
    return Math.min(1.0, Math.max(0.0, Math.round(compositeScore * 1000) / 1000));
  };

  const getRecommendationTier = (score: number) => {
    if (score >= 0.8) return 'HIGH';
    if (score >= 0.6) return 'MODERATE';
    return 'LOW';
  };

  describe('Skill Weighting & Score Normalization', () => {
    it('computes perfect 1.0 score when all required and optional skills match with 1.0 semantic similarity', () => {
      const jobSkills: SkillRequirement[] = [
        { id: 'skill-ts', required: true },
        { id: 'skill-nest', required: true },
        { id: 'skill-docker', required: false },
      ];
      const candidateSkills = ['skill-ts', 'skill-nest', 'skill-docker'];

      const score = computeCandidateMatchScore(candidateSkills, jobSkills, 1.0);
      expect(score).toBe(1.0);
      expect(getRecommendationTier(score)).toBe('HIGH');
    });

    it('heavily prioritizes required skills (weight 2.0) over optional skills (weight 1.0)', () => {
      const jobSkills: SkillRequirement[] = [
        { id: 'skill-required-1', required: true },
        { id: 'skill-required-2', required: true },
        { id: 'skill-optional-1', required: false },
      ]; // Total weight: 2 + 2 + 1 = 5

      // Candidate A matches 2 required skills (weight 4/5 = 0.8)
      const candASkills = ['skill-required-1', 'skill-required-2'];
      const scoreA = computeCandidateMatchScore(candASkills, jobSkills, 0.5);

      // Candidate B matches only 1 optional skill (weight 1/5 = 0.2)
      const candBSkills = ['skill-optional-1'];
      const scoreB = computeCandidateMatchScore(candBSkills, jobSkills, 0.5);

      expect(scoreA).toBeGreaterThan(scoreB);
      expect(scoreA).toBe(0.68); // 0.6 * 0.8 + 0.4 * 0.5 = 0.48 + 0.2 = 0.68
      expect(scoreB).toBe(0.32); // 0.6 * 0.2 + 0.4 * 0.5 = 0.12 + 0.2 = 0.32
    });

    it('safely handles zero-skill jobs without division-by-zero NaN exceptions', () => {
      const emptyJobSkills: SkillRequirement[] = [];
      const score = computeCandidateMatchScore(['skill-any'], emptyJobSkills, 0.75);

      expect(Number.isNaN(score)).toBe(false);
      expect(Number.isFinite(score)).toBe(true);
      expect(score).toBe(0.75);
    });

    it('strictly clamps negative or out-of-bound semantic similarities to [0.0, 1.0]', () => {
      const jobSkills: SkillRequirement[] = [{ id: 'skill-1', required: true }];

      const scoreLow = computeCandidateMatchScore([], jobSkills, -0.5);
      expect(scoreLow).toBe(0.0);

      const scoreHigh = computeCandidateMatchScore(['skill-1'], jobSkills, 1.5);
      expect(scoreHigh).toBe(1.0);
    });
  });

  describe('Deterministic Tie-Breaking & Ranking Comparator', () => {
    it('ranks candidates by matchScore DESC, submittedAt ASC, and id ASC deterministically', () => {
      const candidateList = [
        { id: 'cand-003', score: 0.85, submittedAt: new Date('2026-11-20T10:00:00Z') },
        { id: 'cand-001', score: 0.85, submittedAt: new Date('2026-11-20T09:00:00Z') }, // Earlier submission
        { id: 'cand-004', score: 0.95, submittedAt: new Date('2026-11-20T11:00:00Z') }, // Highest score
        { id: 'cand-002', score: 0.85, submittedAt: new Date('2026-11-20T09:00:00Z') }, // Identical time, tie-break by ID
      ];

      const ranked = [...candidateList].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const timeDiff = a.submittedAt.getTime() - b.submittedAt.getTime();
        if (timeDiff !== 0) return timeDiff;
        return a.id.localeCompare(b.id);
      });

      expect(ranked[0].id).toBe('cand-004'); // Score 0.95
      expect(ranked[1].id).toBe('cand-001'); // Score 0.85, submitted 09:00, id 'cand-001'
      expect(ranked[2].id).toBe('cand-002'); // Score 0.85, submitted 09:00, id 'cand-002'
      expect(ranked[3].id).toBe('cand-003'); // Score 0.85, submitted 10:00
    });
  });
});
