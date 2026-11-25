import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { JobStatus } from '../generated/prisma/enums.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
} from '../cvs/cv-analysis-client.js';
import { DatabaseService } from '../database/database.service.js';
import { JobRecommendationsService } from './job-recommendations.service.js';

vi.mock('../database/database.service.js', () => ({
  DatabaseService: class DatabaseService {},
}));

describe('JobRecommendationsService', () => {
  const profile = {
    id: 'student-1',
    skills: [{ skill: { name: 'Python' } }],
  };
  const makeJob = (id: string, publishedAt: Date) => ({
    id,
    title: `Engineer ${id}`,
    description: 'Build software.',
    location: 'Hanoi',
    workMode: 'HYBRID',
    publishedAt,
    createdAt: publishedAt,
    status: JobStatus.PUBLISHED,
    company: { name: 'Example Co', location: 'Hanoi' },
    category: { id: 'category-1', name: 'Engineering' },
    skills: [
      {
        skill: { id: 'skill-python', name: 'Python' },
        required: true,
      },
    ],
  });

  let service: JobRecommendationsService;
  let db: {
    client: {
      studentProfile: { findUnique: ReturnType<typeof vi.fn> };
      job: { findMany: ReturnType<typeof vi.fn> };
    };
  };
  let ai: { calculateMatch: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    db = {
      client: {
        studentProfile: { findUnique: vi.fn().mockResolvedValue(profile) },
        job: { findMany: vi.fn() },
      },
    };
    ai = { calculateMatch: vi.fn() };
    service = new JobRecommendationsService(
      db as unknown as DatabaseService,
      ai as unknown as CvAnalysisClient,
    );
  });

  it('ranks unique published jobs by score and assigns stable page ranks', async () => {
    const older = makeJob('job-older', new Date('2026-01-01T00:00:00Z'));
    const newer = makeJob('job-newer', new Date('2026-02-01T00:00:00Z'));
    const draft = {
      ...makeJob('job-draft', new Date()),
      status: JobStatus.DRAFT,
    };
    db.client.job.findMany.mockResolvedValue([older, newer, older, draft]);
    ai.calculateMatch.mockImplementation(({ jobId }: { jobId: string }) =>
      Promise.resolve({
        score: jobId === 'job-newer' ? 90 : 60,
        skillScore: jobId === 'job-newer' ? 90 : 60,
        semanticScore: null,
        matchedSkills: ['Python'],
        missingSkills: ['Docker'],
        explanation: 'Matched 1 of 2 required skills.',
        engineVersion: 'rule-based-v1',
        advisoryOnly: true as const,
      }),
    );

    const result = await service.getRecommendations('user-1', {
      page: 1,
      pageSize: 1,
    });

    expect(db.client.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: JobStatus.PUBLISHED },
        orderBy: [
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
      }),
    );
    expect(ai.calculateMatch).toHaveBeenCalledTimes(2);
    expect(ai.calculateMatch).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: 'student-1',
        jobId: 'job-older',
        studentSkills: ['Python'],
        requiredSkills: ['Python'],
        preferredSkills: [],
      }),
    );
    expect(result).toMatchObject({
      profileStatus: 'READY',
      data: [{ id: 'job-newer', rank: 1, match: { score: 90 } }],
      meta: { page: 1, pageSize: 1, total: 2, totalPages: 2 },
    });

    const secondPage = await service.getRecommendations('user-1', {
      page: 2,
      pageSize: 1,
    });
    expect(secondPage.data).toMatchObject([{ id: 'job-older', rank: 2 }]);
  });

  it('distinguishes a missing profile from a profile without confirmed skills', async () => {
    db.client.studentProfile.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.getRecommendations('user-1', { page: 1, pageSize: 20 }),
    ).resolves.toMatchObject({
      profileStatus: 'PROFILE_MISSING',
      data: [],
      meta: { total: 0, totalPages: 0 },
    });

    db.client.studentProfile.findUnique.mockResolvedValueOnce({
      ...profile,
      skills: [],
    });
    await expect(
      service.getRecommendations('user-1', { page: 1, pageSize: 20 }),
    ).resolves.toMatchObject({
      profileStatus: 'SKILLS_MISSING',
      data: [],
    });
    expect(db.client.job.findMany).not.toHaveBeenCalled();
    expect(ai.calculateMatch).not.toHaveBeenCalled();
  });

  it('surfaces AI timeouts as an unavailable recommendation response', async () => {
    db.client.job.findMany.mockResolvedValue([
      makeJob('job-1', new Date('2026-01-01T00:00:00Z')),
    ]);
    ai.calculateMatch.mockRejectedValue(new AnalysisFailure('AI_TIMEOUT'));

    await expect(
      service.getRecommendations('user-1', { page: 1, pageSize: 20 }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
