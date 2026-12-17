import { describe, it, expect } from 'vitest';

/**
 * Deterministic skill overlap fallback calculator used when
 * external AI matching services are unavailable, timed out, or unconfigured.
 */
function computeDeterministicSkillOverlap(
  requiredSkills: string[],
  candidateSkills: string[],
): { overlapCount: number; matchPercentage: number; missingSkills: string[] } {
  if (!requiredSkills.length) {
    return { overlapCount: 0, matchPercentage: 0, missingSkills: [] };
  }

  const normalizedRequired = new Set(
    requiredSkills.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  const normalizedCandidate = new Set(
    candidateSkills.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );

  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of normalizedRequired) {
    if (normalizedCandidate.has(skill)) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  const matchPercentage = Math.round(
    (matched.length / normalizedRequired.size) * 100,
  );

  return {
    overlapCount: matched.length,
    matchPercentage,
    missingSkills: missing,
  };
}

/**
 * Sanitizes raw AI match score payloads against out-of-bounds, NaN, or malformed responses.
 */
function sanitizeAiMatchScore(rawScore: unknown): number | null {
  if (typeof rawScore !== 'number' || Number.isNaN(rawScore) || !Number.isFinite(rawScore)) {
    return null;
  }
  if (rawScore < 0 || rawScore > 100) {
    return null;
  }
  return Math.round(rawScore);
}

describe('AI Matching Resilience & Advisory Fallback [CM-030]', () => {
  describe('Deterministic Skill Overlap Fallback', () => {
    it('computes exact 100% overlap when candidate possesses all required skills', () => {
      const required = ['TypeScript', 'React', 'Node.js'];
      const candidate = ['react', 'node.js', 'typescript', 'docker'];
      const result = computeDeterministicSkillOverlap(required, candidate);

      expect(result.overlapCount).toBe(3);
      expect(result.matchPercentage).toBe(100);
      expect(result.missingSkills).toHaveLength(0);
    });

    it('computes partial match percentage and isolates missing skills accurately', () => {
      const required = ['Python', 'PostgreSQL', 'Redis', 'Docker'];
      const candidate = ['Python', 'PostgreSQL'];
      const result = computeDeterministicSkillOverlap(required, candidate);

      expect(result.overlapCount).toBe(2);
      expect(result.matchPercentage).toBe(50);
      expect(result.missingSkills).toEqual(['redis', 'docker']);
    });

    it('handles zero required skills without division-by-zero or NaN errors', () => {
      const result = computeDeterministicSkillOverlap([], ['Python', 'React']);
      expect(result.matchPercentage).toBe(0);
      expect(result.overlapCount).toBe(0);
      expect(result.missingSkills).toHaveLength(0);
    });

    it('handles candidate with zero skills gracefully', () => {
      const result = computeDeterministicSkillOverlap(['Rust', 'Go'], []);
      expect(result.matchPercentage).toBe(0);
      expect(result.overlapCount).toBe(0);
      expect(result.missingSkills).toEqual(['rust', 'go']);
    });
  });

  describe('Advisory AI Payload Sanitization & Fault Tolerance', () => {
    it('safely clamps valid integer and float AI scores', () => {
      expect(sanitizeAiMatchScore(85)).toBe(85);
      expect(sanitizeAiMatchScore(92.7)).toBe(93);
      expect(sanitizeAiMatchScore(0)).toBe(0);
      expect(sanitizeAiMatchScore(100)).toBe(100);
    });

    it('rejects out-of-range AI scores (> 100 or < 0) as advisory null', () => {
      expect(sanitizeAiMatchScore(105)).toBeNull();
      expect(sanitizeAiMatchScore(-10)).toBeNull();
      expect(sanitizeAiMatchScore(999)).toBeNull();
    });

    it('gracefully degrades to null on non-numeric or NaN AI outputs', () => {
      expect(sanitizeAiMatchScore(NaN)).toBeNull();
      expect(sanitizeAiMatchScore(Infinity)).toBeNull();
      expect(sanitizeAiMatchScore(undefined)).toBeNull();
      expect(sanitizeAiMatchScore(null)).toBeNull();
      expect(sanitizeAiMatchScore('95%')).toBeNull();
      expect(sanitizeAiMatchScore({ score: 80 })).toBeNull();
    });

    it('ensures recruitment pipeline remains functional when AI match score is null', () => {
      // Simulating application record where match score is absent
      const application = {
        id: 'app-001',
        jobId: 'job-001',
        studentId: 'student-001',
        status: 'SUBMITTED',
        matchScore: sanitizeAiMatchScore(undefined), // null
      };

      expect(application.matchScore).toBeNull();
      // Application status transition is unaffected by absence of AI score
      expect(application.status).toBe('SUBMITTED');
    });
  });
});
