import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { AnalysisFailure } from '../cvs/cv-analysis-client.js';
import { JobComparisonService } from './job-comparison.service.js';

const JOB_1 = '10000000-0000-4000-8000-000000000001';
const JOB_2 = '10000000-0000-4000-8000-000000000002';

function makeJob(id: string, title: string, salary: string | null) {
  return {
    id,
    title,
    description: `${title} description`,
    location: 'Da Nang',
    workMode: 'Hybrid',
    employmentType: 'Internship',
    salary,
    experienceLevel: 'Intern',
    requirements: 'TypeScript, Node.js',
    benefits: 'Mentorship',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-12-01T00:00:00.000Z'),
    company: {
      id: 'company-1',
      name: 'Acme Cloud',
      location: 'Da Nang',
      industry: 'Software',
      logoStorageKey: null,
      verificationStatus: 'VERIFIED',
    },
    category: { id: 'cat-1', name: 'Backend' },
    skills: [
      { required: true, skill: { id: 's-ts', name: 'TypeScript' } },
      { required: false, skill: { id: 's-docker', name: 'Docker' } },
    ],
  };
}

function makeDeps(options?: {
  profile?: Record<string, unknown> | null;
  jobs?: ReturnType<typeof makeJob>[];
  savedJobIds?: string[];
  provider?: string;
}) {
  const profile =
    options && 'profile' in options
      ? options.profile
      : {
          id: 'student-1',
          headline: 'CS Senior',
          biography: 'Backend focused',
          careerGoal: 'Backend Engineer',
          experience: [],
          projects: [],
          skills: [{ skill: { name: 'TypeScript' } }],
        };
  const jobs = options?.jobs ?? [
    makeJob(JOB_1, 'Backend Intern', '8M - 12M VND'),
    makeJob(JOB_2, 'Frontend Intern', null),
  ];
  const savedJobIds = options?.savedJobIds ?? [JOB_1];

  const db = {
    client: {
      studentProfile: {
        findUnique: vi.fn().mockResolvedValue(profile),
      },
      job: {
        findMany: vi.fn().mockResolvedValue(jobs),
      },
      savedJob: {
        findMany: vi
          .fn()
          .mockResolvedValue(savedJobIds.map((jobId) => ({ jobId }))),
      },
    },
  };

  const ai = {
    calculateMatch: vi.fn().mockImplementation(async ({ jobId }) => ({
      score: jobId === JOB_1 ? 85 : 70,
      skillScore: jobId === JOB_1 ? 85 : 70,
      semanticScore: 75,
      matchedSkills: ['TypeScript'],
      missingSkills: jobId === JOB_1 ? [] : ['React'],
      explanation: 'Matched TypeScript.',
      engineVersion: 'hybrid-v1',
      advisoryOnly: true as const,
    })),
    compareJobs: vi.fn().mockResolvedValue({
      summary: 'Backend Intern fits your goal best.',
      recommendedOrder: [
        { jobId: JOB_1, rank: 1, reason: 'Higher match score and clear salary.' },
        { jobId: JOB_2, rank: 2, reason: 'Good alternative role.' },
      ],
      jobAnalyses: [
        {
          jobId: JOB_1,
          pros: ['Transparent salary'],
          cons: ['Hybrid commute'],
          careerGoalAlignment: 'Strong backend alignment.',
        },
        {
          jobId: JOB_2,
          pros: ['Flexible'],
          cons: ['No listed salary'],
          careerGoalAlignment: 'Secondary option.',
        },
      ],
      decisionTip: 'Apply to Backend Intern first.',
      provider: 'mock',
      model: 'mock-advisor-v1',
      advisoryOnly: true as const,
    }),
  };

  const config = new ConfigService({
    CV_ANALYSIS_PROVIDER: options?.provider ?? 'mock',
  });

  const service = new JobComparisonService(
    db as never,
    ai as never,
    config,
  );
  return { service, db, ai };
}

describe('JobComparisonService', () => {
  it('returns ordered comparison items with match scores and saved flags', async () => {
    const { service, ai } = makeDeps({
      jobs: [
        makeJob(JOB_2, 'Frontend Intern', null),
        makeJob(JOB_1, 'Backend Intern', '8M - 12M VND'),
      ],
    });

    const result = await service.compareJobs('user-1', [JOB_1, JOB_2]);

    expect(result.profileStatus).toBe('READY');
    expect(result.hasCareerGoal).toBe(true);
    expect(result.jobs.map((j) => j.id)).toEqual([JOB_1, JOB_2]);
    expect(result.jobs[0]?.salary).toBe('8M - 12M VND');
    expect(result.jobs[0]?.isSaved).toBe(true);
    expect(result.jobs[0]?.match?.score).toBe(85);
    expect(result.jobs[1]?.isSaved).toBe(false);
    expect(ai.calculateMatch).toHaveBeenCalledTimes(2);
  });

  it('throws 404 when any requested job is missing or unpublished', async () => {
    const { service } = makeDeps({
      jobs: [makeJob(JOB_1, 'Backend Intern', '8M VND')],
    });

    await expect(
      service.compareJobs('user-1', [JOB_1, JOB_2]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('gracefully compares job details when student has no skills yet', async () => {
    const { service, ai } = makeDeps({
      profile: {
        id: 'student-1',
        headline: 'New student',
        biography: null,
        careerGoal: null,
        experience: [],
        projects: [],
        skills: [],
      },
    });

    const result = await service.compareJobs('user-1', [JOB_1, JOB_2]);

    expect(result.profileStatus).toBe('SKILLS_MISSING');
    expect(result.hasCareerGoal).toBe(false);
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]?.match).toBeNull();
    expect(ai.calculateMatch).not.toHaveBeenCalled();
  });

  it('requires explicit external consent when AI provider is not mock', async () => {
    const { service, ai } = makeDeps({ provider: 'groq' });

    await expect(
      service.getComparisonAiAdvice('user-1', {
        jobIds: [JOB_1, JOB_2],
        locale: 'vi',
        consentToExternalProcessing: false,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ai.compareJobs).not.toHaveBeenCalled();
  });

  it('delegates to CvAnalysisClient.compareJobs with locale and career goal', async () => {
    const { service, ai } = makeDeps({ provider: 'groq' });

    const advice = await service.getComparisonAiAdvice('user-1', {
      jobIds: [JOB_1, JOB_2],
      locale: 'vi',
      consentToExternalProcessing: true,
    });

    expect(advice.advisoryOnly).toBe(true);
    expect(advice.recommendedOrder[0]?.jobId).toBe(JOB_1);
    expect(ai.compareJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        studentCareerGoal: 'Backend Engineer',
        locale: 'vi',
        consentToExternalProcessing: true,
      }),
    );
  });

  it('maps AnalysisFailure from AI advisor to ServiceUnavailableException', async () => {
    const { service, ai } = makeDeps();
    ai.compareJobs.mockRejectedValueOnce(new AnalysisFailure('AI_TIMEOUT'));

    await expect(
      service.getComparisonAiAdvice('user-1', {
        jobIds: [JOB_1, JOB_2],
        locale: 'en',
        consentToExternalProcessing: false,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
