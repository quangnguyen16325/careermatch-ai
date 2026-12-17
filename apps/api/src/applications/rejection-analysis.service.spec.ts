import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from './applications.service.js';
import type { DatabaseService } from '../database/database.service.js';
import type { CvAnalysisClient } from '../cvs/cv-analysis-client.js';

describe('application rejection analysis', () => {
  const failed = {
    id: 'rejection-1',
    applicationId: 'application-1',
    cvId: 'cv-1',
    cvAnalysisId: 'failed-cv-analysis',
    status: 'FAILED',
    locale: 'en',
    consentToExternalProcessing: false,
    result: null,
    progress: null,
    errorCode: 'AI_UNAVAILABLE',
  };
  const queued = {
    ...failed,
    cvAnalysisId: 'new-cv-analysis',
    status: 'QUEUED',
    consentToExternalProcessing: true,
    errorCode: null,
  };
  const application = {
    id: 'application-1',
    studentId: 'student-1',
    jobId: 'job-1',
    status: 'REJECTED',
    cv: { id: 'cv-1', deletedAt: null },
    student: {},
    job: {},
    history: [],
  };

  let service: ApplicationsService;
  let mockDb: {
    client: {
      studentProfile: { findUnique: ReturnType<typeof vi.fn> };
      application: { findFirst: ReturnType<typeof vi.fn> };
      cvAnalysis: {
        findFirst: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
      };
      rejectionAnalysis: {
        findUnique: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
    };
  };

  beforeEach(() => {
    mockDb = {
      client: {
        studentProfile: {
          findUnique: vi.fn().mockResolvedValue({ id: 'student-1' }),
        },
        application: {
          findFirst: vi.fn().mockResolvedValue(application),
        },
        cvAnalysis: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'new-cv-analysis' }),
          findUnique: vi.fn().mockResolvedValue({
            status: 'QUEUED',
            summary: null,
            errorCode: null,
          }),
        },
        rejectionAnalysis: {
          findUnique: vi
            .fn()
            .mockResolvedValueOnce(failed)
            .mockResolvedValue(queued),
          create: vi.fn(),
          update: vi.fn().mockResolvedValue(queued),
        },
      },
    };

    service = new ApplicationsService(
      mockDb as unknown as DatabaseService,
      {} as unknown as CvAnalysisClient,
      undefined,
      { get: () => 'mock' } as unknown as ConfigService,
    );
  });

  it('restarts failed analysis with a new queued CV analysis and preserves consent', async () => {
    const result = await service.startRejectionAnalysis(
      'student-user-1',
      'application-1',
      {
        consentToExternalProcessing: true,
        locale: 'en',
      },
    );

    expect(mockDb.client.cvAnalysis.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cvId: 'cv-1',
          requestedAt: expect.any(Date),
        }),
        select: { id: true },
      }),
    );
    expect(mockDb.client.rejectionAnalysis.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rejection-1' },
        data: expect.objectContaining({
          cvAnalysisId: 'new-cv-analysis',
          status: 'QUEUED',
          consentToExternalProcessing: true,
          errorCode: null,
        }),
      }),
    );
    expect(result.status).toBe('QUEUED');
  });

  it('rejects analysis requests unless the application is declined', async () => {
    mockDb.client.application.findFirst.mockResolvedValue({
      ...application,
      status: 'REVIEWING',
    });

    await expect(
      service.startRejectionAnalysis('student-user-1', 'application-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns the original submitted CV extraction for comparison', async () => {
    const snapshot = {
      skills: [{ name: 'TypeScript' }],
      education: ['Computer Science'],
      experience: ['Internship'],
      projects: ['Portfolio'],
      certificates: [],
      careerGoal: 'Backend developer',
    };
    mockDb.client.rejectionAnalysis.findUnique.mockReset().mockResolvedValue({
      ...queued,
      status: 'COMPLETED',
      result: { summary: 'Analysis complete.' },
    });
    mockDb.client.cvAnalysis.findUnique.mockResolvedValue({
      status: 'COMPLETED',
      summary: snapshot,
      errorCode: null,
    });

    const result = await service.getRejectionAnalysis(
      'student-user-1',
      'application-1',
    );

    expect(result.submittedCvSnapshot).toEqual(snapshot);
    expect(mockDb.client.rejectionAnalysis.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ result: snapshot }),
      }),
    );
  });
});
