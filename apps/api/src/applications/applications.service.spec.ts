import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationsService } from './applications.service.js';
import { DatabaseService } from '../database/database.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
} from '../cvs/cv-analysis-client.js';
import {
  CvStorageError,
  CvStorageService,
} from '../cvs/cv-storage.service.js';
import {
  ApplicationStatus,
  CvAnalysisStatus,
  InterviewStatus,
  JobStatus,
  JobMatchStatus,
  NotificationType,
  UserRole,
} from '../generated/prisma/enums.js';

describe('ApplicationsService', () => {
  let service: ApplicationsService;
  let mockDb: {
    client: {
      studentProfile: {
        findUnique: ReturnType<typeof vi.fn>;
      };
      employerProfile: {
        findUnique: ReturnType<typeof vi.fn>;
      };
      job: {
        findUnique: ReturnType<typeof vi.fn>;
      };
      application: {
        findUnique: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
      cvAnalysis: {
        findFirst: ReturnType<typeof vi.fn>;
      };
      jobMatch: {
        findUnique: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
      };
      auditLog: {
        create: ReturnType<typeof vi.fn>;
      };
      $transaction: ReturnType<typeof vi.fn>;
    };
  };

  const mockStudentUser = { id: 'user-student-1' };
  const mockStudentProfile = {
    id: 'student-profile-1',
    userId: mockStudentUser.id,
    fullName: 'Jane Doe',
  };

  const mockCompany = {
    id: 'company-1',
    name: 'Tech Corp',
    employers: [{ userId: 'employer-user-1' }, { userId: 'employer-user-2' }],
  };

  const mockEmployerUser = { id: 'employer-user-1' };
  const mockEmployerProfile = {
    id: 'employer-profile-1',
    userId: mockEmployerUser.id,
    companyId: mockCompany.id,
    company: mockCompany,
  };

  const mockPublishedJob = {
    id: 'job-1',
    title: 'Fullstack Engineer',
    companyId: mockCompany.id,
    status: JobStatus.PUBLISHED,
    company: mockCompany,
  };

  beforeEach(() => {
    mockDb = {
      client: {
        studentProfile: {
          findUnique: vi.fn(),
        },
        employerProfile: {
          findUnique: vi.fn(),
        },
        job: {
          findUnique: vi.fn(),
        },
        application: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
        },
        cvAnalysis: {
          findFirst: vi.fn(),
        },
        jobMatch: {
          findUnique: vi.fn(),
          create: vi.fn(),
          updateMany: vi.fn(),
        },
        auditLog: {
          create: vi.fn(),
        },
        $transaction: vi.fn(),
      },
    };

    service = new ApplicationsService(mockDb as unknown as DatabaseService);
  });

  describe('applyForJob', () => {
    it('throws NotFoundException if student profile does not exist', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {}),
      ).rejects.toThrow(NotFoundException);
    });

    describe('recalculateApplicationMatch', () => {
      const application = {
        id: 'application-1',
        studentId: 'student-profile-1',
        jobId: 'job-1',
        cvId: 'submitted-cv-1',
        student: {
          userId: 'student-user-1',
          fullName: 'Candidate',
          user: { id: 'student-user-1', email: 'candidate@example.test' },
          skills: [{ skill: { name: 'React' } }],
        },
        job: {
          id: 'job-1',
          title: 'Backend Engineer',
          description: 'Build Node.js and REST API services.',
          requirements: 'Experience with PostgreSQL.',
          skills: [],
          company: { employers: [{ userId: 'employer-user-1' }] },
          category: null,
        },
        cv: {
          id: 'submitted-cv-1',
          storageKey: 'b98ac354-7bb0-4b6c-aad7-25182f24cf54',
          sizeBytes: 123,
          deletedAt: null,
        },
        history: [],
        interviews: [],
      };

      it('matches against the submitted CV analysis and keeps inferred requirements disclosed', async () => {
        const calculateMatch = vi.fn().mockResolvedValue({
          calculationStatus: 'COMPLETED',
          requirementsSource: 'DESCRIPTION_INFERRED',
          errorCode: null,
          score: 90,
          skillScore: 90,
          semanticScore: null,
          matchedSkills: ['node.js'],
          missingSkills: ['postgresql'],
          explanation: 'Rule-based estimate from the job description.',
          engineVersion: 'rule-based-v2-description',
          advisoryOnly: true,
        });
        const ai = { calculateMatch } as unknown as CvAnalysisClient;
        const storage = {
          verify: vi.fn().mockResolvedValue(undefined),
        } as unknown as CvStorageService;
        const matchRecord = {
          id: 'match-1',
          status: 'COMPLETED',
          score: 90,
          requirementsSource: 'DESCRIPTION_INFERRED',
        };
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(matchRecord);
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst.mockResolvedValue({
          id: 'submitted-cv-analysis-1',
          provider: 'mock',
          model: 'mock-keyword',
          summary: { projects: ['Built an internal Node.js API.'] },
          skills: [
            {
              evidence: 'Node.js',
              skill: { name: 'node.js' },
            },
          ],
        });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          ai,
          storage,
        );
        await expect(
          serviceWithAi.recalculateApplicationMatch(
            mockEmployerUser.id,
            application.id,
            UserRole.EMPLOYER,
          ),
        ).resolves.toEqual(matchRecord);

        expect(calculateMatch).toHaveBeenCalledWith(
          expect.objectContaining({
            studentId: application.studentId,
            jobId: application.jobId,
            studentSkills: ['node.js'],
            requiredSkills: [],
            preferredSkills: [],
            includeSemantic: false,
            jobDescription: expect.stringContaining('PostgreSQL'),
          }),
          expect.any(AbortSignal),
        );
        expect(calculateMatch.mock.calls[0][0].studentSkills).not.toContain(
          'React',
        );
        expect(mockDb.client.jobMatch.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              applicationId: application.id,
              cvId: 'submitted-cv-1',
            }),
          }),
        );
        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              cvAnalysisId: 'submitted-cv-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
              status: 'COMPLETED',
              requirementsSource: 'DESCRIPTION_INFERRED',
              supportingEvidence: expect.arrayContaining([
                expect.objectContaining({
                  skill: 'node.js',
                  source: 'PROJECT',
                  excerpt: 'Built an internal Node.js API.',
                }),
              ]),
            }),
          }),
        );
      });

      it('retains the submitted analysis source when matching fails', async () => {
        const calculateMatch = vi
          .fn()
          .mockRejectedValue(new AnalysisFailure('AI_INVALID_RESPONSE'));
        const storage = {
          verify: vi.fn().mockResolvedValue(undefined),
        } as unknown as CvStorageService;
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.FAILED,
            errorCode: 'AI_INVALID_RESPONSE',
            cvAnalysisId: 'submitted-cv-analysis-1',
            cvAnalysisProvider: 'mock',
            cvAnalysisModel: 'mock-keyword',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst.mockResolvedValue({
          id: 'submitted-cv-analysis-1',
          provider: 'mock',
          model: 'mock-keyword',
          summary: { projects: ['Built an internal Node.js API.'] },
          skills: [
            {
              evidence: 'Node.js',
              skill: { name: 'node.js' },
            },
          ],
        });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
          storage,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              processingToken: expect.any(String),
            }),
            data: expect.objectContaining({
              status: JobMatchStatus.FAILED,
              errorCode: 'AI_INVALID_RESPONSE',
              cvAnalysisId: 'submitted-cv-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
            }),
          }),
        );
      });

      it('reports pending extraction separately from an unavailable CV source', async () => {
        const calculateMatch = vi.fn();
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.PENDING,
            errorCode: 'CV_ANALYSIS_NOT_READY',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'pending-analysis-1',
            status: CvAnalysisStatus.PROCESSING,
            provider: 'mock',
            model: 'mock-keyword',
            errorCode: null,
          });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(calculateMatch).not.toHaveBeenCalled();
        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: JobMatchStatus.PENDING,
              errorCode: 'CV_ANALYSIS_NOT_READY',
              cvAnalysisId: 'pending-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
            }),
          }),
        );
      });

      it('does not requeue a fresh pending analysis check', async () => {
        const calculateMatch = vi.fn();
        const pending = {
          id: 'match-1',
          status: JobMatchStatus.PENDING,
          updatedAt: new Date(),
          cvId: application.cvId,
        };
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(pending)
          .mockResolvedValueOnce(pending);

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(calculateMatch).not.toHaveBeenCalled();
        expect(mockDb.client.jobMatch.updateMany).not.toHaveBeenCalled();
        expect(mockDb.client.cvAnalysis.findFirst).not.toHaveBeenCalled();
      });

      it('marks a missing submitted CV as source unavailable', async () => {
        const calculateMatch = vi.fn();
        mockDb.client.application.findUnique.mockResolvedValue({
          ...application,
          cvId: null,
        });
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.SOURCE_UNAVAILABLE,
            errorCode: 'SUBMITTED_CV_UNAVAILABLE',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(calculateMatch).not.toHaveBeenCalled();
        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: JobMatchStatus.SOURCE_UNAVAILABLE,
              errorCode: 'SUBMITTED_CV_UNAVAILABLE',
              score: null,
            }),
          }),
        );
      });

      it('preserves the storage failure reason when extraction has no completed analysis', async () => {
        const calculateMatch = vi.fn();
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.SOURCE_UNAVAILABLE,
            errorCode: 'CV_FILE_NOT_FOUND',
            cvAnalysisId: 'failed-analysis-1',
            cvAnalysisProvider: 'mock',
            cvAnalysisModel: 'mock-keyword',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'failed-analysis-1',
            status: CvAnalysisStatus.FAILED,
            provider: 'mock',
            model: 'mock-keyword',
            errorCode: 'CV_FILE_NOT_FOUND',
          });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(calculateMatch).not.toHaveBeenCalled();
        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: JobMatchStatus.SOURCE_UNAVAILABLE,
              errorCode: 'CV_FILE_NOT_FOUND',
              cvAnalysisId: 'failed-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
            }),
          }),
        );
      });

      it('does not match with a completed extraction when the submitted CV file is missing', async () => {
        const calculateMatch = vi.fn();
        const verify = vi
          .fn()
          .mockRejectedValue(new CvStorageError('CV_FILE_NOT_FOUND'));
        const storage = {
          verify,
        } as unknown as CvStorageService;
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.SOURCE_UNAVAILABLE,
            errorCode: 'CV_FILE_NOT_FOUND',
            cvAnalysisId: 'submitted-cv-analysis-1',
            cvAnalysisProvider: 'mock',
            cvAnalysisModel: 'mock-keyword',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst.mockResolvedValue({
          id: 'submitted-cv-analysis-1',
          provider: 'mock',
          model: 'mock-keyword',
          summary: { projects: [] },
          skills: [{ evidence: 'Node.js', skill: { name: 'node.js' } }],
        });

        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
          storage,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(verify).toHaveBeenCalledWith(
          application.cv.storageKey,
          application.cv.sizeBytes,
        );
        expect(calculateMatch).not.toHaveBeenCalled();
        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: JobMatchStatus.SOURCE_UNAVAILABLE,
              errorCode: 'CV_FILE_NOT_FOUND',
              cvAnalysisId: 'submitted-cv-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
            }),
          }),
        );
      });

      it('reports completed analysis with no extracted skills as insufficient evidence', async () => {
        mockDb.client.application.findUnique.mockResolvedValue(application);
        mockDb.client.jobMatch.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'match-1',
            status: JobMatchStatus.INSUFFICIENT_EVIDENCE,
            errorCode: 'CV_SKILLS_NOT_EXTRACTED',
          });
        mockDb.client.jobMatch.create.mockResolvedValue({ id: 'match-1' });
        mockDb.client.jobMatch.updateMany.mockResolvedValue({ count: 1 });
        mockDb.client.cvAnalysis.findFirst.mockResolvedValue({
          id: 'submitted-cv-analysis-1',
          provider: 'mock',
          model: 'mock-keyword',
          summary: { projects: [] },
          skills: [],
        });

        const storage = {
          verify: vi.fn().mockResolvedValue(undefined),
        } as unknown as CvStorageService;
        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch: vi.fn() } as unknown as CvAnalysisClient,
          storage,
        );
        await serviceWithAi.recalculateApplicationMatch(
          mockEmployerUser.id,
          application.id,
          UserRole.EMPLOYER,
        );

        expect(mockDb.client.jobMatch.updateMany).toHaveBeenLastCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: JobMatchStatus.INSUFFICIENT_EVIDENCE,
              errorCode: 'CV_SKILLS_NOT_EXTRACTED',
              cvAnalysisId: 'submitted-cv-analysis-1',
              cvAnalysisProvider: 'mock',
              cvAnalysisModel: 'mock-keyword',
            }),
          }),
        );
      });

      it('checks employer ownership before requesting a recalculation', async () => {
        const calculateMatch = vi.fn();
        mockDb.client.application.findUnique.mockResolvedValue({
          ...application,
          job: {
            ...application.job,
            company: { employers: [{ userId: 'another-employer' }] },
          },
        });
        const serviceWithAi = new ApplicationsService(
          mockDb as unknown as DatabaseService,
          { calculateMatch } as unknown as CvAnalysisClient,
        );

        await expect(
          serviceWithAi.recalculateApplicationMatch(
            mockEmployerUser.id,
            application.id,
            UserRole.EMPLOYER,
          ),
        ).rejects.toThrow(ForbiddenException);
        expect(calculateMatch).not.toHaveBeenCalled();
      });
    });

    it('throws NotFoundException if job does not exist', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(null);

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if job is not PUBLISHED', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue({
        ...mockPublishedJob,
        status: JobStatus.DRAFT,
      });

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException if student has already applied for this job', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(mockPublishedJob);
      mockDb.client.application.findUnique.mockResolvedValue({ id: 'existing-app' });

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {}),
      ).rejects.toThrow(ConflictException);
    });

    it('handles concurrent P2002 conflict and throws ConflictException', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(mockPublishedJob);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      const p2002Error = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint violation',
        { code: 'P2002', clientVersion: '6.0.0' },
      );
      mockDb.client.$transaction.mockRejectedValue(p2002Error);

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {}),
      ).rejects.toThrow(ConflictException);
    });

    it('successfully applies for a job in a transaction with history, notifications, and audit log', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(mockPublishedJob);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      const mockCreatedApplication = {
        id: 'new-app-1',
        studentId: mockStudentProfile.id,
        jobId: mockPublishedJob.id,
        status: ApplicationStatus.SUBMITTED,
        coverLetter: 'Passionate about coding',
      };

      const mockTx = {
        application: {
          create: vi.fn().mockResolvedValue(mockCreatedApplication),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'history-1' }),
        },
        notification: {
          create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.applyForJob(mockStudentUser.id, 'job-1', {
        coverLetter: 'Passionate about coding',
      });

      expect(mockTx.application.create).toHaveBeenCalledWith({
        data: {
          studentId: mockStudentProfile.id,
          jobId: 'job-1',
          status: ApplicationStatus.SUBMITTED,
          coverLetter: 'Passionate about coding',
        },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'new-app-1',
          fromStatus: null,
          toStatus: ApplicationStatus.SUBMITTED,
          changedById: mockStudentUser.id,
          reason: 'Candidate submitted initial application.',
        },
      });

      expect(mockTx.notification.create).toHaveBeenCalledTimes(2);
      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'employer-user-1',
          type: NotificationType.NEW_APPLICATION,
          title: 'New Application Received',
          body: `${mockStudentProfile.fullName} submitted an application for ${mockPublishedJob.title}.`,
          data: {
            jobId: mockPublishedJob.id,
            applicationId: 'new-app-1',
            studentId: mockStudentProfile.id,
            applicantName: mockStudentProfile.fullName,
          },
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockStudentUser.id,
          action: 'APPLICATION_SUBMITTED',
          entity: 'Application',
          entityId: 'new-app-1',
          metadata: {
            jobId: mockPublishedJob.id,
            jobTitle: mockPublishedJob.title,
          },
        },
      });

      expect(result).toBe(mockCreatedApplication);
    });

    it('rejects a cvId that is missing, deleted, or owned by another student', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(mockPublishedJob);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      const mockTx = {
        cv: { findFirst: vi.fn().mockResolvedValue(null) },
        application: { create: vi.fn() },
      };
      mockDb.client.$transaction.mockImplementation(async (callback) => callback(mockTx));

      await expect(
        service.applyForJob(mockStudentUser.id, 'job-1', {
          cvId: '11111111-1111-4111-8111-111111111111',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockTx.application.create).not.toHaveBeenCalled();
    });

    it('attaches an owned CV when cvId is provided', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.job.findUnique.mockResolvedValue(mockPublishedJob);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      const cvId = '11111111-1111-4111-8111-111111111111';
      const createdWithCv = {
        id: 'new-app-cv',
        studentId: mockStudentProfile.id,
        jobId: mockPublishedJob.id,
        cvId,
        status: ApplicationStatus.SUBMITTED,
        cv: {
          id: cvId,
          originalName: 'Le_Quang_Tho_CV.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 20480,
          createdAt: new Date('2026-11-29T00:00:00Z'),
        },
      };

      const mockTx = {
        cv: { findFirst: vi.fn().mockResolvedValue({ id: cvId }) },
        application: { create: vi.fn().mockResolvedValue(createdWithCv) },
        applicationStatusHistory: { create: vi.fn().mockResolvedValue({ id: 'h-1' }) },
        notification: { create: vi.fn().mockResolvedValue({ id: 'n-1' }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: 'a-1' }) },
      };
      mockDb.client.$transaction.mockImplementation(async (callback) => callback(mockTx));

      const result = await service.applyForJob(mockStudentUser.id, 'job-1', {
        cvId,
      });

      expect(mockTx.cv.findFirst).toHaveBeenCalledWith({
        where: { id: cvId, studentId: mockStudentProfile.id, deletedAt: null },
        select: { id: true },
      });
      expect(mockTx.application.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ cvId }),
          include: expect.objectContaining({
            cv: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
                createdAt: true,
              },
            },
          }),
        }),
      );
      expect(result).toBe(createdWithCv);
    });
  });

  describe('withdrawApplication', () => {
    it('throws NotFoundException if student profile does not exist', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException if application does not exist', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if application belongs to another student', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        studentId: 'other-student-profile-id',
      });

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException if application has active interview', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        studentId: mockStudentProfile.id,
        status: ApplicationStatus.INTERVIEW,
        job: { company: mockCompany },
      });

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if application is already in terminal state', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        studentId: mockStudentProfile.id,
        status: ApplicationStatus.REJECTED,
        job: { company: mockCompany },
      });

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if conditional update count is 0 (race condition)', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        studentId: mockStudentProfile.id,
        status: ApplicationStatus.SUBMITTED,
        job: { title: 'Engineer', company: mockCompany },
      });

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      await expect(
        service.withdrawApplication(mockStudentUser.id, 'app-1', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully withdraws application, creates history, notifies employer, and logs audit', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      const mockApplication = {
        id: 'app-1',
        studentId: mockStudentProfile.id,
        status: ApplicationStatus.REVIEWING,
        job: { id: 'job-1', title: 'Engineer', company: mockCompany },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApplication);

      const mockWithdrawnApplication = {
        ...mockApplication,
        status: ApplicationStatus.WITHDRAWN,
      };

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn().mockResolvedValue(mockWithdrawnApplication),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'hist-1' }),
        },
        notification: {
          create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.withdrawApplication(mockStudentUser.id, 'app-1', {
        reason: 'Found alternative offer',
      });

      expect(mockTx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'app-1',
          studentId: mockStudentProfile.id,
          status: {
            in: [
              ApplicationStatus.SUBMITTED,
              ApplicationStatus.REVIEWING,
              ApplicationStatus.SHORTLISTED,
            ],
          },
        },
        data: {
          status: ApplicationStatus.WITHDRAWN,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'app-1',
          fromStatus: ApplicationStatus.REVIEWING,
          toStatus: ApplicationStatus.WITHDRAWN,
          reason: 'Found alternative offer',
          changedById: mockStudentUser.id,
        },
      });

      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'employer-user-1',
          type: NotificationType.APPLICATION_WITHDRAWN,
          title: 'Application Withdrawn',
          body: `${mockStudentProfile.fullName} has withdrawn their application for ${mockApplication.job.title}.`,
          data: {
            jobId: mockApplication.job.id,
            applicationId: 'app-1',
          },
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockStudentUser.id,
          action: 'APPLICATION_WITHDRAWN',
          entity: 'Application',
          entityId: 'app-1',
          metadata: {
            previousStatus: ApplicationStatus.REVIEWING,
            newStatus: ApplicationStatus.WITHDRAWN,
            reason: 'Found alternative offer',
          },
        },
      });

      expect(result).toBe(mockWithdrawnApplication);
    });
  });

  describe('getMyApplications', () => {
    it('returns paginated applications with metadata', async () => {
      mockDb.client.studentProfile.findUnique.mockResolvedValue(mockStudentProfile);
      mockDb.client.application.count.mockResolvedValue(15);
      mockDb.client.application.findMany.mockResolvedValue([
        { id: 'app-1', status: ApplicationStatus.SUBMITTED },
      ]);

      const result = await service.getMyApplications(mockStudentUser.id, {
        page: 2,
        pageSize: 5,
        status: ApplicationStatus.SUBMITTED,
      });

      expect(mockDb.client.application.count).toHaveBeenCalledWith({
        where: {
          studentId: mockStudentProfile.id,
          status: ApplicationStatus.SUBMITTED,
        },
      });

      expect(mockDb.client.application.findMany).toHaveBeenCalledWith({
        where: {
          studentId: mockStudentProfile.id,
          status: ApplicationStatus.SUBMITTED,
        },
        skip: 5,
        take: 5,
        orderBy: { submittedAt: 'desc' },
        include: expect.any(Object),
      });

      expect(result).toEqual({
        data: [{ id: 'app-1', status: ApplicationStatus.SUBMITTED }],
        meta: {
          total: 15,
          page: 2,
          pageSize: 5,
          totalPages: 3,
        },
      });
    });
  });

  describe('getEmployerApplications', () => {
    it('throws NotFoundException if employer profile not found', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.getEmployerApplications(mockEmployerUser.id, {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if employer has no company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue({
        ...mockEmployerProfile,
        companyId: null,
        company: null,
      });

      await expect(
        service.getEmployerApplications(mockEmployerUser.id, {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException if filtered jobId does not exist', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.job.findUnique.mockResolvedValue(null);

      await expect(
        service.getEmployerApplications(mockEmployerUser.id, { jobId: 'job-999' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if filtered jobId does not belong to employer company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.job.findUnique.mockResolvedValue({
        id: 'job-other',
        companyId: 'other-company',
      });

      await expect(
        service.getEmployerApplications(mockEmployerUser.id, { jobId: 'job-other' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns paginated applications with search filter', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.count.mockResolvedValue(1);
      mockDb.client.application.findMany.mockResolvedValue([
        { id: 'app-1', status: ApplicationStatus.SUBMITTED },
      ]);

      const result = await service.getEmployerApplications(mockEmployerUser.id, {
        page: 1,
        pageSize: 10,
        search: 'Jane',
        status: ApplicationStatus.SUBMITTED,
      });

      expect(mockDb.client.application.count).toHaveBeenCalledWith({
        where: {
          job: { companyId: mockCompany.id },
          status: ApplicationStatus.SUBMITTED,
          student: {
            OR: [
              { fullName: { contains: 'Jane', mode: 'insensitive' } },
              { user: { email: { contains: 'Jane', mode: 'insensitive' } } },
            ],
          },
        },
      });
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });

    it('allows ADMIN to query applications across all companies', async () => {
      mockDb.client.application.count.mockResolvedValue(5);
      mockDb.client.application.findMany.mockResolvedValue([
        { id: 'app-1', status: ApplicationStatus.SUBMITTED },
      ]);

      const result = await service.getEmployerApplications(
        'admin-user',
        { page: 1, pageSize: 10 },
        UserRole.ADMIN,
      );

      expect(mockDb.client.employerProfile.findUnique).not.toHaveBeenCalled();
      expect(result.meta.total).toBe(5);
    });
  });

  describe('getJobApplications', () => {
    it('delegates to getEmployerApplications with combined query', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.job.findUnique.mockResolvedValue({ companyId: mockCompany.id });
      mockDb.client.application.count.mockResolvedValue(1);
      mockDb.client.application.findMany.mockResolvedValue([
        { id: 'app-1', status: ApplicationStatus.SUBMITTED },
      ]);

      const result = await service.getJobApplications(mockEmployerUser.id, 'job-1', {
        page: 1,
        pageSize: 10,
      });

      expect(result.data).toHaveLength(1);
    });
  });

  describe('reviewApplication', () => {
    it('throws NotFoundException if application not found', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.reviewApplication(mockEmployerUser.id, 'app-not-found'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if application belongs to another company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        job: { companyId: 'other-comp' },
      });

      await expect(
        service.reviewApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns application without changes if already in REVIEWING status (idempotent)', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      const reviewingApp = {
        id: 'app-1',
        status: ApplicationStatus.REVIEWING,
        job: { companyId: mockCompany.id },
      };
      mockDb.client.application.findUnique.mockResolvedValue(reviewingApp);

      const result = await service.reviewApplication(mockEmployerUser.id, 'app-1');

      expect(result).toBe(reviewingApp);
      expect(mockDb.client.$transaction).not.toHaveBeenCalled();
    });

    it('throws BadRequestException if transition is invalid (e.g. from REJECTED)', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        status: ApplicationStatus.REJECTED,
        job: { companyId: mockCompany.id },
      });

      await expect(
        service.reviewApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if conditional update count is 0', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        status: ApplicationStatus.SUBMITTED,
        job: { companyId: mockCompany.id },
      });

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };
      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      await expect(
        service.reviewApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully transitions from SUBMITTED to REVIEWING with history and audit log', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      const app = {
        id: 'app-1',
        status: ApplicationStatus.SUBMITTED,
        job: { companyId: mockCompany.id },
      };
      mockDb.client.application.findUnique.mockResolvedValue(app);

      const reviewedApp = {
        ...app,
        status: ApplicationStatus.REVIEWING,
      };

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn().mockResolvedValue(reviewedApp),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'hist-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.reviewApplication(mockEmployerUser.id, 'app-1', {
        note: 'Reviewing candidate portfolio',
      });

      expect(mockTx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'app-1',
          status: ApplicationStatus.SUBMITTED,
        },
        data: {
          status: ApplicationStatus.REVIEWING,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'app-1',
          fromStatus: ApplicationStatus.SUBMITTED,
          toStatus: ApplicationStatus.REVIEWING,
          reason: 'Reviewing candidate portfolio',
          changedById: mockEmployerUser.id,
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockEmployerUser.id,
          action: 'APPLICATION_REVIEWED',
          entity: 'Application',
          entityId: 'app-1',
          metadata: {
            previousStatus: ApplicationStatus.SUBMITTED,
            newStatus: ApplicationStatus.REVIEWING,
            note: 'Reviewing candidate portfolio',
          },
        },
      });

      expect(result).toBe(reviewedApp);
    });
  });

  describe('shortlistApplication', () => {
    it('throws NotFoundException if application not found', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.shortlistApplication(mockEmployerUser.id, 'app-not-found'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if application belongs to another company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        job: { companyId: 'other-comp' },
      });

      await expect(
        service.shortlistApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException if transition is invalid (e.g. from WITHDRAWN)', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        status: ApplicationStatus.WITHDRAWN,
        job: { companyId: mockCompany.id },
      });

      await expect(
        service.shortlistApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if conditional update count is 0', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        id: 'app-1',
        status: ApplicationStatus.REVIEWING,
        job: { companyId: mockCompany.id },
      });

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };
      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      await expect(
        service.shortlistApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully shortlists candidate with notification, history, and audit log', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      const app = {
        id: 'app-1',
        status: ApplicationStatus.REVIEWING,
        job: {
          id: 'job-1',
          title: 'Fullstack Engineer',
          companyId: mockCompany.id,
          company: mockCompany,
        },
        student: {
          id: 'student-1',
          userId: 'student-user-1',
        },
      };
      mockDb.client.application.findUnique.mockResolvedValue(app);

      const shortlistedApp = {
        ...app,
        status: ApplicationStatus.SHORTLISTED,
      };

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn().mockResolvedValue(shortlistedApp),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'hist-1' }),
        },
        notification: {
          create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.shortlistApplication(mockEmployerUser.id, 'app-1', {
        note: 'Impressive interview task solution',
      });

      expect(mockTx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'app-1',
          status: {
            in: [ApplicationStatus.SUBMITTED, ApplicationStatus.REVIEWING],
          },
        },
        data: {
          status: ApplicationStatus.SHORTLISTED,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'app-1',
          fromStatus: ApplicationStatus.REVIEWING,
          toStatus: ApplicationStatus.SHORTLISTED,
          reason: 'Impressive interview task solution',
          changedById: mockEmployerUser.id,
        },
      });

      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'student-user-1',
          type: NotificationType.APPLICATION_SHORTLISTED,
          title: 'Application Shortlisted',
          body: `${mockCompany.name} has shortlisted your application for ${app.job.title}.`,
          data: {
            jobId: 'job-1',
            applicationId: 'app-1',
          },
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockEmployerUser.id,
          action: 'APPLICATION_SHORTLISTED',
          entity: 'Application',
          entityId: 'app-1',
          metadata: {
            previousStatus: ApplicationStatus.REVIEWING,
            newStatus: ApplicationStatus.SHORTLISTED,
            reason: 'Impressive interview task solution',
          },
        },
      });

      expect(result).toBe(shortlistedApp);
    });
  });

  describe('getApplicationById', () => {
    it('throws NotFoundException if application not found', async () => {
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.getApplicationById(mockStudentUser.id, 'app-not-found', UserRole.STUDENT),
      ).rejects.toThrow(NotFoundException);
    });

    it('allows student owner to view their application', async () => {
      const mockApp = {
        id: 'app-1',
        student: { userId: mockStudentUser.id },
        job: { company: mockCompany },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      const result = await service.getApplicationById(
        mockStudentUser.id,
        'app-1',
        UserRole.STUDENT,
      );

      expect(result).toBe(mockApp);
    });

    it('throws ForbiddenException when student tries to view another student application', async () => {
      const mockApp = {
        id: 'app-1',
        student: { userId: 'other-user' },
        job: { company: mockCompany },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      await expect(
        service.getApplicationById(mockStudentUser.id, 'app-1', UserRole.STUDENT),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows employer owner of the job to view application', async () => {
      const mockApp = {
        id: 'app-1',
        student: { userId: 'student-user-1' },
        job: {
          company: {
            employers: [{ userId: 'employer-user-1' }],
          },
        },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      const result = await service.getApplicationById(
        'employer-user-1',
        'app-1',
        UserRole.EMPLOYER,
      );

      expect(result).toBe(mockApp);
    });

    it('throws ForbiddenException when employer from another company tries to view application', async () => {
      const mockApp = {
        id: 'app-1',
        student: { userId: 'student-user-1' },
        job: {
          company: {
            employers: [{ userId: 'employer-user-1' }],
          },
        },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      await expect(
        service.getApplicationById('other-employer-user', 'app-1', UserRole.EMPLOYER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows ADMIN to view any application', async () => {
      const mockApp = {
        id: 'app-1',
        student: { userId: 'student-user-1' },
        job: { company: mockCompany },
      };
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      const result = await service.getApplicationById('admin-user-1', 'app-1', UserRole.ADMIN);

      expect(result).toBe(mockApp);
    });
  });

  describe('acceptApplication', () => {
    const mockInterviewingApp = {
      id: 'app-1',
      status: ApplicationStatus.INTERVIEW,
      job: {
        id: 'job-1',
        title: 'Backend Engineer',
        companyId: mockCompany.id,
        company: mockCompany,
      },
      student: {
        id: 'student-1',
        userId: 'student-user-1',
      },
    };

    it('throws NotFoundException if application not found', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.acceptApplication(mockEmployerUser.id, 'app-not-found'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if employer from another company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        ...mockInterviewingApp,
        job: { ...mockInterviewingApp.job, companyId: 'other-comp' },
      });

      await expect(
        service.acceptApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException (APPLICATION_TERMINAL_STATE) if already in terminal state', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        ...mockInterviewingApp,
        status: ApplicationStatus.ACCEPTED,
      });

      await expect(
        service.acceptApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException (INVALID_STATE_TRANSITION) if application is not in INTERVIEW stage', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        ...mockInterviewingApp,
        status: ApplicationStatus.SHORTLISTED,
      });

      await expect(
        service.acceptApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if conditional update count is 0', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(mockInterviewingApp);

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };
      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      await expect(
        service.acceptApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully accepts candidate, completes pending interviews, notifies student, and logs audit', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(mockInterviewingApp);

      const acceptedApp = {
        ...mockInterviewingApp,
        status: ApplicationStatus.ACCEPTED,
      };

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn().mockResolvedValue(acceptedApp),
        },
        interview: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'hist-1' }),
        },
        notification: {
          create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.acceptApplication(mockEmployerUser.id, 'app-1', {
        note: 'Welcome to the team!',
      });

      expect(mockTx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'app-1',
          status: ApplicationStatus.INTERVIEW,
        },
        data: {
          status: ApplicationStatus.ACCEPTED,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.interview.updateMany).toHaveBeenCalledWith({
        where: {
          applicationId: 'app-1',
          status: { in: [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED] },
        },
        data: {
          status: InterviewStatus.COMPLETED,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'app-1',
          fromStatus: ApplicationStatus.INTERVIEW,
          toStatus: ApplicationStatus.ACCEPTED,
          reason: 'Welcome to the team!',
          changedById: mockEmployerUser.id,
        },
      });

      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'student-user-1',
          type: NotificationType.APPLICATION_ACCEPTED,
          title: 'Congratulations! Application Accepted',
          body: `${mockCompany.name} has accepted your application for ${mockInterviewingApp.job.title}.`,
          data: {
            jobId: 'job-1',
            applicationId: 'app-1',
          },
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockEmployerUser.id,
          action: 'APPLICATION_ACCEPTED',
          entity: 'Application',
          entityId: 'app-1',
          metadata: {
            previousStatus: ApplicationStatus.INTERVIEW,
            newStatus: ApplicationStatus.ACCEPTED,
            note: 'Welcome to the team!',
          },
        },
      });

      expect(result).toBe(acceptedApp);
    });
  });

  describe('rejectApplication', () => {
    const mockApp = {
      id: 'app-1',
      status: ApplicationStatus.SHORTLISTED,
      job: {
        id: 'job-1',
        title: 'Backend Engineer',
        companyId: mockCompany.id,
        company: mockCompany,
      },
      student: {
        id: 'student-1',
        userId: 'student-user-1',
      },
    };

    it('throws NotFoundException if application not found', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(null);

      await expect(
        service.rejectApplication(mockEmployerUser.id, 'app-not-found'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if employer from another company', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        ...mockApp,
        job: { ...mockApp.job, companyId: 'other-comp' },
      });

      await expect(
        service.rejectApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException (APPLICATION_TERMINAL_STATE) if already in terminal state', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue({
        ...mockApp,
        status: ApplicationStatus.REJECTED,
      });

      await expect(
        service.rejectApplication(mockEmployerUser.id, 'app-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully rejects candidate, cancels pending interviews, notifies student, and logs audit', async () => {
      mockDb.client.employerProfile.findUnique.mockResolvedValue(mockEmployerProfile);
      mockDb.client.application.findUnique.mockResolvedValue(mockApp);

      const rejectedApp = {
        ...mockApp,
        status: ApplicationStatus.REJECTED,
      };

      const mockTx = {
        application: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi.fn().mockResolvedValue(rejectedApp),
        },
        interview: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        applicationStatusHistory: {
          create: vi.fn().mockResolvedValue({ id: 'hist-1' }),
        },
        notification: {
          create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      mockDb.client.$transaction.mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await service.rejectApplication(mockEmployerUser.id, 'app-1', {
        reason: 'Selected candidate with higher cloud experience.',
      });

      expect(mockTx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'app-1',
          status: {
            in: [
              ApplicationStatus.SUBMITTED,
              ApplicationStatus.REVIEWING,
              ApplicationStatus.SHORTLISTED,
              ApplicationStatus.INTERVIEW,
            ],
          },
        },
        data: {
          status: ApplicationStatus.REJECTED,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.interview.updateMany).toHaveBeenCalledWith({
        where: {
          applicationId: 'app-1',
          status: { in: [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED] },
        },
        data: {
          status: InterviewStatus.CANCELLED,
          notes: 'Cancelled due to candidate application rejection.',
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: 'app-1',
          fromStatus: ApplicationStatus.SHORTLISTED,
          toStatus: ApplicationStatus.REJECTED,
          reason: 'Selected candidate with higher cloud experience.',
          changedById: mockEmployerUser.id,
        },
      });

      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'student-user-1',
          type: NotificationType.APPLICATION_REJECTED,
          title: 'Application Update',
          body: `Your application for ${mockApp.job.title} at ${mockCompany.name} was not selected.`,
          data: {
            jobId: 'job-1',
            applicationId: 'app-1',
          },
        },
      });

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockEmployerUser.id,
          action: 'APPLICATION_REJECTED',
          entity: 'Application',
          entityId: 'app-1',
          metadata: {
            previousStatus: ApplicationStatus.SHORTLISTED,
            newStatus: ApplicationStatus.REJECTED,
            reason: 'Selected candidate with higher cloud experience.',
          },
        },
      });

      expect(result).toBe(rejectedApp);
    });
  });

  describe('updateHiringOutcome', () => {
    it('calls acceptApplication when outcome is ACCEPTED', async () => {
      const spy = vi.spyOn(service, 'acceptApplication').mockResolvedValue({ id: 'app-1' } as any);

      await service.updateHiringOutcome(mockEmployerUser.id, 'app-1', {
        outcome: 'ACCEPTED',
        note: 'Offer accepted',
      });

      expect(spy).toHaveBeenCalledWith(
        mockEmployerUser.id,
        'app-1',
        { note: 'Offer accepted' },
        UserRole.EMPLOYER,
      );
    });

    it('calls rejectApplication when outcome is REJECTED', async () => {
      const spy = vi.spyOn(service, 'rejectApplication').mockResolvedValue({ id: 'app-1' } as any);

      await service.updateHiringOutcome(mockEmployerUser.id, 'app-1', {
        outcome: 'REJECTED',
        reason: 'Not selected',
      });

      expect(spy).toHaveBeenCalledWith(
        mockEmployerUser.id,
        'app-1',
        { reason: 'Not selected' },
        UserRole.EMPLOYER,
      );
    });
  });

  describe('downloadApplicationCv', () => {
    const mockStorage = {
      read: vi.fn(),
    };
    const appWithCv = {
      id: 'app-1',
      student: { userId: mockStudentUser.id },
      job: {
        company: {
          employers: [{ userId: mockEmployerUser.id }],
        },
      },
      cv: {
        id: 'cv-1',
        originalName: 'Le_Quang_Tho_CV.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12,
        storageKey: 'students/s1/cv-1.pdf',
        deletedAt: null,
      },
    };

    beforeEach(() => {
      mockStorage.read.mockReset();
      mockDb.client.auditLog.create.mockResolvedValue({ id: 'audit-cv-1' });
      service = new ApplicationsService(
        mockDb as unknown as DatabaseService,
        undefined,
        mockStorage as any,
      );
    });

    it('streams attached CV bytes and writes an audit log for the owning employer', async () => {
      const pdfBytes = Buffer.from('%PDF-1.4\n...');
      mockDb.client.application.findUnique.mockResolvedValue(appWithCv);
      mockStorage.read.mockResolvedValue(pdfBytes);

      const res = await service.downloadApplicationCv(
        mockEmployerUser.id,
        'app-1',
        UserRole.EMPLOYER,
      );

      expect(res).toEqual({
        bytes: pdfBytes,
        name: 'Le_Quang_Tho_CV.pdf',
        mimeType: 'application/pdf',
      });
      expect(mockStorage.read).toHaveBeenCalledWith('students/s1/cv-1.pdf', 12);
      expect(mockDb.client.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: mockEmployerUser.id,
          action: 'APPLICATION_CV_DOWNLOADED',
          entity: 'Application',
          entityId: 'app-1',
          metadata: { cvId: 'cv-1', role: UserRole.EMPLOYER },
        },
      });
    });

    it('forbids unrelated employers and unrelated students', async () => {
      mockDb.client.application.findUnique.mockResolvedValue(appWithCv);

      await expect(
        service.downloadApplicationCv('other-employer', 'app-1', UserRole.EMPLOYER),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.downloadApplicationCv('other-student', 'app-1', UserRole.STUDENT),
      ).rejects.toThrow(ForbiddenException);

      expect(mockStorage.read).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when no CV is attached or the CV was soft-deleted', async () => {
      mockDb.client.application.findUnique.mockResolvedValueOnce({
        ...appWithCv,
        cv: null,
      });
      await expect(
        service.downloadApplicationCv(mockEmployerUser.id, 'app-1', UserRole.EMPLOYER),
      ).rejects.toThrow(NotFoundException);

      mockDb.client.application.findUnique.mockResolvedValueOnce({
        ...appWithCv,
        cv: { ...appWithCv.cv, deletedAt: new Date('2026-11-29T00:00:00Z') },
      });
      await expect(
        service.downloadApplicationCv(mockEmployerUser.id, 'app-1', UserRole.EMPLOYER),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
