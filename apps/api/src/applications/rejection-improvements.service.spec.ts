import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../database/database.service.js';
import {
  CvImprovementGenerationResult,
  CvAnalysisClient,
  AnalysisFailure,
} from '../cvs/cv-analysis-client.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ApplicationStatus,
  CvAnalysisStatus,
  RejectionImprovementType,
} from '../generated/prisma/enums.js';
import { ApplicationsService } from './applications.service.js';

describe('ApplicationsService rejection improvements', () => {
  const application = {
    id: 'application-1',
    studentId: 'student-1',
    status: ApplicationStatus.DECLINED,
    cv: { id: 'submitted-cv-1', deletedAt: null },
    student: {
      id: 'student-1',
      fullName: 'Jane Doe',
      headline: 'Junior developer',
      careerGoal: 'Backend developer',
      education: [],
      experience: [],
      projects: [
        { name: 'Inventory API', description: 'Built REST endpoints.' },
      ],
      skills: [{ skill: { name: 'Node.js' } }],
    },
    job: {
      id: 'job-1',
      title: 'Backend Developer',
      description: 'Build APIs with Node.js.',
      company: { name: 'Example Co' },
      skills: [{ required: true, skill: { name: 'Node.js' } }],
    },
    history: [
      {
        toStatus: ApplicationStatus.DECLINED,
        reason: 'Please provide more project details.',
      },
    ],
  };

  const analysis = {
    id: 'rejection-analysis-1',
    status: CvAnalysisStatus.COMPLETED,
    cvId: 'submitted-cv-1',
    cvAnalysis: {
      cvId: 'submitted-cv-1',
      summary: {
        skills: [{ name: 'Node.js' }],
        education: [],
        experience: [],
        projects: ['Inventory API: Built REST endpoints.'],
        certificates: [],
        careerGoal: 'Backend developer',
      },
    },
    consentToExternalProcessing: false,
    locale: 'en',
    result: { summary: 'Analysis complete.' },
  };

  const generated: CvImprovementGenerationResult = {
    professionalSummary: 'Junior developer focused on backend work.',
    projectOrder: ['profile-0'],
    projectRewrites: [
      {
        sourceId: 'profile-0',
        description: 'Built REST endpoints for the Inventory API.',
      },
    ],
    featuredSkills: ['Node.js'],
    missingInformation: ['Add verified project outcomes.'],
    provider: 'mock',
    model: 'mock-advisor-v1',
    advisoryOnly: true,
  };

  let db: {
    client: {
      studentProfile: { findUnique: ReturnType<typeof vi.fn> };
      application: { findFirst: ReturnType<typeof vi.fn> };
      rejectionAnalysis: { findUnique: ReturnType<typeof vi.fn> };
      rejectionImprovementTask: {
        findUnique: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
        findUniqueOrThrow: ReturnType<typeof vi.fn>;
      };
      rejectionImprovementVersion: {
        findFirst: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
        findUniqueOrThrow: ReturnType<typeof vi.fn>;
      };
      $transaction: ReturnType<typeof vi.fn>;
    };
  };
  let ai: {
    generateCvImprovement: ReturnType<typeof vi.fn>;
    generateStarExamples: ReturnType<typeof vi.fn>;
    generateCoverLetter: ReturnType<typeof vi.fn>;
  };
  let transaction: {
    rejectionImprovementTask: {
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    rejectionImprovementVersion: {
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
  };
  let service: ApplicationsService;

  beforeEach(() => {
    transaction = {
      rejectionImprovementTask: {
        findUnique: vi.fn().mockResolvedValue({
          generationVersion: 1,
          currentVersion: 0,
          status: 'GENERATING',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      rejectionImprovementVersion: {
        create: vi.fn().mockResolvedValue({
          id: 'draft-1',
          taskId: 'task-1',
          version: 1,
          content: generated,
          editedContent: null,
          status: 'PREVIEW_READY',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'draft-1',
          taskId: 'task-1',
          version: 1,
          content: generated,
          editedContent: null,
          status: 'APPROVED',
        }),
      },
    };
    db = {
      client: {
        studentProfile: {
          findUnique: vi.fn().mockResolvedValue({ id: 'student-1' }),
        },
        application: {
          findFirst: vi.fn().mockResolvedValue(application),
        },
        rejectionAnalysis: {
          findUnique: vi.fn().mockResolvedValue(analysis),
        },
        rejectionImprovementTask: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({
            id: 'task-1',
            generationVersion: 1,
            currentVersion: 0,
          }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn(),
        },
        rejectionImprovementVersion: {
          findFirst: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn(),
        },
        $transaction: vi.fn((callback: (client: unknown) => unknown) =>
          callback(transaction),
        ),
      },
    };
    ai = {
      generateCvImprovement: vi.fn().mockResolvedValue(generated),
      generateStarExamples: vi.fn(),
      generateCoverLetter: vi.fn(),
    };
    service = new ApplicationsService(
      db as unknown as DatabaseService,
      ai as unknown as CvAnalysisClient,
    );
  });

  it('generates and persists a version from the declined application submitted CV', async () => {
    const result = await service.generateRejectionImprovement(
      'student-user-1',
      application.id,
      RejectionImprovementType.CV,
    );

    expect(db.client.application.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: application.id, studentId: 'student-1' },
      }),
    );
    expect(ai.generateCvImprovement).toHaveBeenCalledWith(
      expect.objectContaining({
        submittedCv: expect.objectContaining({
          skills: ['Node.js'],
          projects: ['Inventory API: Built REST endpoints.'],
        }),
        rejectionFeedback: 'Please provide more project details.',
        job: expect.objectContaining({ title: 'Backend Developer' }),
      }),
    );
    expect(result).toMatchObject({
      version: 1,
      status: 'PREVIEW_READY',
      content: generated,
    });
  });

  it('does not generate a preview for an application owned by another student', async () => {
    db.client.application.findFirst.mockResolvedValue(null);

    await expect(
      service.generateRejectionImprovement(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'APPLICATION_NOT_FOUND' }),
    });
    expect(ai.generateCvImprovement).not.toHaveBeenCalled();
    expect(db.client.rejectionImprovementTask.create).not.toHaveBeenCalled();
  });

  it('refuses generation unless rejection analysis is completed for the submitted CV', async () => {
    db.client.rejectionAnalysis.findUnique.mockResolvedValue({
      ...analysis,
      status: CvAnalysisStatus.QUEUED,
    });

    await expect(
      service.generateRejectionImprovement(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(db.client.rejectionImprovementTask.create).not.toHaveBeenCalled();

    db.client.rejectionAnalysis.findUnique.mockResolvedValue({
      ...analysis,
      cvAnalysis: { ...analysis.cvAnalysis, cvId: 'different-cv' },
    });
    await expect(
      service.generateRejectionImprovement(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'SUBMITTED_CV_ANALYSIS_MISMATCH',
      }),
    });
    expect(db.client.rejectionImprovementTask.create).not.toHaveBeenCalled();
  });

  it('marks provider failures as retryable without returning a successful preview', async () => {
    ai.generateCvImprovement.mockRejectedValue(
      new AnalysisFailure('AI_TIMEOUT'),
    );

    await expect(
      service.generateRejectionImprovement(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'AI_TIMEOUT' }),
    });
    expect(db.client.rejectionImprovementTask.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'task-1', generationVersion: 1, status: 'GENERATING' },
        data: expect.objectContaining({
          status: 'FAILED',
          errorCode: 'AI_TIMEOUT',
        }),
      }),
    );
    expect(
      transaction.rejectionImprovementVersion.create,
    ).not.toHaveBeenCalled();
  });

  it('does not allow edited draft links to add an undocumented project source', async () => {
    db.client.rejectionImprovementTask.findUnique.mockResolvedValue({
      id: 'task-1',
      currentVersion: 1,
      status: 'PREVIEW_READY',
    });
    db.client.rejectionImprovementVersion.findFirst.mockResolvedValue({
      id: 'draft-1',
      version: 1,
      status: 'PREVIEW_READY',
      content: generated as unknown as Prisma.JsonValue,
    });

    await expect(
      service.updateRejectionImprovementDraft(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
        1,
        {
          content: {
            ...generated,
            projectOrder: ['invented-project'],
          },
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INVALID_IMPROVEMENT_SOURCE' }),
    });
    expect(
      db.client.rejectionImprovementVersion.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('requires explicit approval before task completion', async () => {
    db.client.rejectionImprovementTask.findUnique.mockResolvedValue({
      id: 'task-1',
      currentVersion: 1,
      status: 'PREVIEW_READY',
    });
    db.client.rejectionImprovementVersion.findFirst.mockResolvedValue({
      id: 'draft-1',
      version: 1,
      status: 'PREVIEW_READY',
      content: generated as unknown as Prisma.JsonValue,
      editedContent: null,
    });

    await expect(
      service.completeRejectionImprovement(
        'student-user-1',
        application.id,
        RejectionImprovementType.CV,
        1,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IMPROVEMENT_VERSION_NOT_APPROVED',
      }),
    });
    expect(
      transaction.rejectionImprovementTask.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('persists approval and completion as separate student actions', async () => {
    db.client.rejectionImprovementTask.findUnique
      .mockResolvedValueOnce({
        id: 'task-1',
        currentVersion: 1,
        status: 'PREVIEW_READY',
      })
      .mockResolvedValueOnce({
        id: 'task-1',
        currentVersion: 1,
        status: 'APPROVED',
      });
    db.client.rejectionImprovementVersion.findFirst
      .mockResolvedValueOnce({
        id: 'draft-1',
        version: 1,
        status: 'PREVIEW_READY',
        content: generated as unknown as Prisma.JsonValue,
        editedContent: null,
      })
      .mockResolvedValueOnce({
        id: 'draft-1',
        version: 1,
        status: 'APPROVED',
        content: generated as unknown as Prisma.JsonValue,
        editedContent: null,
      });
    transaction.rejectionImprovementVersion.findUniqueOrThrow
      .mockResolvedValueOnce({ id: 'draft-1', status: 'APPROVED' })
      .mockResolvedValueOnce({ id: 'draft-1', status: 'COMPLETED' });

    await service.approveRejectionImprovement(
      'student-user-1',
      application.id,
      RejectionImprovementType.CV,
      1,
    );
    await service.completeRejectionImprovement(
      'student-user-1',
      application.id,
      RejectionImprovementType.CV,
      1,
    );

    expect(
      transaction.rejectionImprovementTask.updateMany,
    ).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: 'task-1', currentVersion: 1, status: 'PREVIEW_READY' },
        data: expect.objectContaining({ status: 'APPROVED' }),
      }),
    );
    expect(
      transaction.rejectionImprovementTask.updateMany,
    ).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: 'task-1', currentVersion: 1, status: 'APPROVED' },
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
  });
});
