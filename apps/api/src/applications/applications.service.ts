import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
  type ImprovementGenerationRequest,
} from '../cvs/cv-analysis-client.js';
import {
  CvStorageError,
  CvStorageService,
  storageUnavailable,
} from '../cvs/cv-storage.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ApplicationStatus,
  CvAnalysisStatus,
  InterviewStatus,
  JobMatchRequirementsSource,
  JobMatchStatus,
  JobStatus,
  NotificationType,
  RejectionImprovementType,
  UserRole,
} from '../generated/prisma/enums.js';
import { canTransitionApplication } from '../recruitment/recruitment-transitions.js';
import { ApplyJobDto } from './dto/apply-job.dto.js';
import { WithdrawApplicationDto } from './dto/withdraw-application.dto.js';
import { QueryMyApplicationsDto } from './dto/query-applications.dto.js';
import { QueryJobApplicationsDto } from './dto/query-job-applications.dto.js';
import { ShortlistCandidateDto } from './dto/shortlist-candidate.dto.js';
import { ReviewCandidateDto } from './dto/review-candidate.dto.js';
import { AcceptApplicationDto } from './dto/accept-application.dto.js';
import { RejectApplicationDto } from './dto/reject-application.dto.js';
import { HiringOutcomeDto } from './dto/hiring-outcome.dto.js';
import { ConfigService } from '@nestjs/config';
import { RejectionAnalysisDto } from './dto/rejection-analysis.dto.js';
import { UpdateRejectionImprovementDraftDto } from './dto/rejection-analysis.dto.js';

const cvAttachmentSelect = {
  id: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
} satisfies Prisma.CvSelect;

const applicationMatchSelect = {
  id: true,
  applicationId: true,
  cvId: true,
  cvAnalysisId: true,
  status: true,
  requirementsSource: true,
  score: true,
  skillScore: true,
  semanticScore: true,
  matchedSkills: true,
  missingSkills: true,
  supportingEvidence: true,
  explanation: true,
  engineVersion: true,
  errorCode: true,
  cvAnalysisProvider: true,
  cvAnalysisModel: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.JobMatchSelect;

const jsonStringList = (
  value: Prisma.JsonValue | null,
  key: string,
): string[] => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const section = value[key];
  return Array.isArray(section)
    ? section.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0,
      )
    : [];
};

const jsonObjectList = (
  value: Prisma.JsonValue | null,
): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Prisma.JsonObject =>
          item !== null && typeof item === 'object' && !Array.isArray(item),
      )
    : [];

const jsonObject = (
  value: Prisma.JsonValue | null,
): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : null;

const textValue = (value: unknown, limit: number): string | null =>
  typeof value === 'string' && value.trim()
    ? value.trim().slice(0, limit)
    : null;

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);
  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly ai?: CvAnalysisClient,
    @Optional() private readonly cvStorage?: CvStorageService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  private async getStudentProfile(userId: string) {
    const student = await this.db.client.studentProfile.findUnique({
      where: { userId },
    });

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_PROFILE_NOT_FOUND',
        message: 'Student profile does not exist for this account',
      });
    }

    return student;
  }

  private async getEmployerProfile(userId: string) {
    const employer = await this.db.client.employerProfile.findUnique({
      where: { userId },
      include: { company: true },
    });

    if (!employer) {
      throw new NotFoundException({
        code: 'EMPLOYER_PROFILE_NOT_FOUND',
        message: 'Employer profile does not exist for this account',
      });
    }

    if (!employer.companyId || !employer.company) {
      throw new BadRequestException({
        code: 'COMPANY_PROFILE_REQUIRED',
        message: 'You must be associated with a company to perform this action',
      });
    }

    return employer;
  }

  async applyForJob(studentUserId: string, jobId: string, dto: ApplyJobDto) {
    const student = await this.getStudentProfile(studentUserId);

    const job = await this.db.client.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        title: true,
        companyId: true,
        status: true,
        company: {
          select: {
            id: true,
            name: true,
            employers: {
              select: { userId: true },
            },
          },
        },
      },
    });

    if (!job) {
      throw new NotFoundException({
        code: 'JOB_NOT_FOUND',
        message: 'Job not found',
      });
    }

    if (job.status !== JobStatus.PUBLISHED) {
      throw new BadRequestException({
        code: 'JOB_NOT_ACCEPTING_APPLICATIONS',
        message: 'Job is not accepting applications',
      });
    }

    const existing = await this.db.client.application.findUnique({
      where: {
        studentId_jobId: {
          studentId: student.id,
          jobId,
        },
      },
    });

    if (existing) {
      throw new ConflictException({
        code: 'APPLICATION_ALREADY_EXISTS',
        message: 'You have already submitted an application for this job',
      });
    }

    try {
      const created = await this.db.client.$transaction(async (tx) => {
        let attachedCvId: string | null = null;
        if (dto.cvId) {
          const ownedCv = await tx.cv.findFirst({
            where: {
              id: dto.cvId,
              studentId: student.id,
              deletedAt: null,
            },
            select: { id: true },
          });
          if (!ownedCv) {
            throw new BadRequestException({
              code: 'INVALID_CV_ATTACHMENT',
              message:
                'The selected CV was not found or does not belong to your account.',
            });
          }
          attachedCvId = ownedCv.id;
        }

        const application = await tx.application.create({
          data: {
            studentId: student.id,
            jobId,
            ...(attachedCvId ? { cvId: attachedCvId } : {}),
            status: ApplicationStatus.SUBMITTED,
            coverLetter: dto.coverLetter ?? null,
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
            ...(attachedCvId ? { cv: { select: cvAttachmentSelect } } : {}),
          },
        });

        await tx.applicationStatusHistory.create({
          data: {
            applicationId: application.id,
            fromStatus: null,
            toStatus: ApplicationStatus.SUBMITTED,
            changedById: studentUserId,
            reason: 'Candidate submitted initial application.',
          },
        });

        const employerUserIds = job.company.employers.map((e) => e.userId);
        for (const employerUserId of employerUserIds) {
          await tx.notification.create({
            data: {
              userId: employerUserId,
              type: NotificationType.NEW_APPLICATION,
              title: 'New Application Received',
              body: `${student.fullName} submitted an application for ${job.title}.`,
              data: {
                jobId: job.id,
                applicationId: application.id,
                studentId: student.id,
                applicantName: student.fullName,
              },
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: studentUserId,
            action: 'APPLICATION_SUBMITTED',
            entity: 'Application',
            entityId: application.id,
            metadata: {
              jobId: job.id,
              jobTitle: job.title,
            },
          },
        });

        return application;
      });
      await this.recordApplicationMatch(created.id);
      return created;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'APPLICATION_ALREADY_EXISTS',
          message: 'You have already submitted an application for this job',
        });
      }
      throw error;
    }
  }

  private async claimApplicationMatch(application: {
    id: string;
    studentId: string;
    jobId: string;
    cvId: string | null;
  }) {
    const token = randomUUID();
    const existing = await this.db.client.jobMatch.findUnique({
      where: { applicationId: application.id },
      select: { id: true, status: true, updatedAt: true, cvId: true },
    });

    if (existing) {
      const activeLease =
        (existing.status === JobMatchStatus.PROCESSING &&
          Date.now() - existing.updatedAt.getTime() < 120_000) ||
        (existing.status === JobMatchStatus.PENDING &&
          Date.now() - existing.updatedAt.getTime() < 15_000);
      if (
        (existing.status === JobMatchStatus.COMPLETED &&
          existing.cvId === application.cvId) ||
        activeLease
      ) {
        return null;
      }

      const claimed = await this.db.client.jobMatch.updateMany({
        where: {
          id: existing.id,
          status: existing.status,
          updatedAt: existing.updatedAt,
        },
        data: {
          status: JobMatchStatus.PROCESSING,
          cvId: application.cvId,
          cvAnalysisId: null,
          cvAnalysisProvider: null,
          cvAnalysisModel: null,
          processingToken: token,
          errorCode: null,
          attemptCount: { increment: 1 },
        },
      });
      return claimed.count === 1 ? { id: existing.id, token } : null;
    }

    try {
      const created = await this.db.client.jobMatch.create({
        data: {
          studentId: application.studentId,
          jobId: application.jobId,
          applicationId: application.id,
          cvId: application.cvId,
          status: JobMatchStatus.PROCESSING,
          score: null,
          skillScore: null,
          semanticScore: null,
          matchedSkills: [],
          missingSkills: [],
          supportingEvidence: [],
          explanation: null,
          engineVersion: 'pending-v1',
          processingToken: token,
          attemptCount: 1,
        },
        select: { id: true },
      });
      return { id: created.id, token };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return null;
      }
      throw error;
    }
  }

  private async recordApplicationMatch(applicationId: string) {
    if (!this.ai) return;

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        studentId: true,
        jobId: true,
        cvId: true,
        cv: {
          select: {
            id: true,
            storageKey: true,
            sizeBytes: true,
            deletedAt: true,
          },
        },
        job: {
          select: {
            id: true,
            title: true,
            description: true,
            requirements: true,
            skills: {
              select: { required: true, skill: { select: { name: true } } },
            },
          },
        },
      },
    });
    if (!application) return;

    const claim = await this.claimApplicationMatch(application);
    if (!claim) return;

    const saveResult = async (
      result: Prisma.JobMatchUncheckedUpdateManyInput,
    ) => {
      await this.db.client.jobMatch.updateMany({
        where: { id: claim.id, processingToken: claim.token },
        data: { ...result, processingToken: null },
      });
    };

    const finishWithoutMatch = async (
      status: JobMatchStatus,
      errorCode: string,
      explanation: string,
      provenance: {
        cvAnalysisId?: string | null;
        cvAnalysisProvider?: string | null;
        cvAnalysisModel?: string | null;
      } = {},
    ) =>
      saveResult({
        ...provenance,
        status,
        requirementsSource: JobMatchRequirementsSource.NONE,
        score: null,
        skillScore: null,
        semanticScore: null,
        matchedSkills: [],
        missingSkills: [],
        supportingEvidence: [],
        explanation,
        engineVersion: 'rule-based-v2',
        errorCode,
      });

    if (!application.cvId || !application.cv || application.cv.deletedAt) {
      await finishWithoutMatch(
        JobMatchStatus.SOURCE_UNAVAILABLE,
        'SUBMITTED_CV_UNAVAILABLE',
        'The submitted CV document is unavailable, so no match score was calculated.',
      );
      return;
    }

    const analysis = await this.db.client.cvAnalysis.findFirst({
      where: {
        cvId: application.cvId,
        status: CvAnalysisStatus.COMPLETED,
      },
      orderBy: [{ completedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        provider: true,
        model: true,
        summary: true,
        skills: {
          select: {
            evidence: true,
            skill: { select: { name: true } },
          },
        },
      },
    });
    if (!analysis) {
      const latestAttempt = await this.db.client.cvAnalysis.findFirst({
        where: { cvId: application.cvId },
        orderBy: [{ createdAt: 'desc' }],
        select: {
          id: true,
          status: true,
          provider: true,
          model: true,
          errorCode: true,
        },
      });
      const provenance = latestAttempt
        ? {
            cvAnalysisId: latestAttempt.id,
            cvAnalysisProvider: latestAttempt.provider,
            cvAnalysisModel: latestAttempt.model,
          }
        : {};
      if (
        latestAttempt?.status === CvAnalysisStatus.QUEUED ||
        latestAttempt?.status === CvAnalysisStatus.PROCESSING
      ) {
        await finishWithoutMatch(
          JobMatchStatus.PENDING,
          'CV_ANALYSIS_NOT_READY',
          'The submitted CV analysis is still pending. Recalculate after it completes.',
          provenance,
        );
        return;
      }
      const analysisErrorCode =
        latestAttempt?.status === CvAnalysisStatus.FAILED &&
        latestAttempt.errorCode &&
        /^[A-Z0-9_]{1,64}$/.test(latestAttempt.errorCode)
          ? latestAttempt.errorCode
          : latestAttempt?.status === CvAnalysisStatus.FAILED
            ? 'CV_ANALYSIS_FAILED'
            : 'CV_ANALYSIS_NOT_FOUND';
      await finishWithoutMatch(
        JobMatchStatus.SOURCE_UNAVAILABLE,
        analysisErrorCode,
        latestAttempt?.status === CvAnalysisStatus.FAILED
          ? 'The submitted CV analysis failed and cannot provide matching evidence.'
          : 'The submitted CV has no completed analysis available for matching.',
        provenance,
      );
      return;
    }

    const sourceProvenance = {
      cvAnalysisId: analysis.id,
      cvAnalysisProvider: analysis.provider,
      cvAnalysisModel: analysis.model,
    };
    const sourceClaim = await this.db.client.jobMatch.updateMany({
      where: { id: claim.id, processingToken: claim.token },
      data: sourceProvenance,
    });
    if (!sourceClaim.count) return;

    if (!this.cvStorage) {
      await finishWithoutMatch(
        JobMatchStatus.SOURCE_UNAVAILABLE,
        'CV_STORAGE_UNAVAILABLE',
        'The submitted CV document could not be verified, so no match score was calculated.',
        sourceProvenance,
      );
      return;
    }
    try {
      await this.cvStorage.verify(
        application.cv.storageKey,
        application.cv.sizeBytes,
      );
    } catch (error) {
      if (!(error instanceof CvStorageError)) throw error;
      this.logger.warn(
        `Submitted CV storage verification failed: ${error.code}`,
      );
      await finishWithoutMatch(
        JobMatchStatus.SOURCE_UNAVAILABLE,
        error.code,
        'The submitted CV document could not be verified, so no match score was calculated.',
        sourceProvenance,
      );
      return;
    }

    if (analysis.skills.length === 0) {
      await finishWithoutMatch(
        JobMatchStatus.INSUFFICIENT_EVIDENCE,
        'CV_SKILLS_NOT_EXTRACTED',
        'No skills were extracted from the submitted CV, so no match score was calculated.',
        sourceProvenance,
      );
      return;
    }

    const requiredSkills = application.job.skills
      .filter(({ required }) => required)
      .map(({ skill }) => skill.name);
    const preferredSkills = application.job.skills
      .filter(({ required }) => !required)
      .map(({ skill }) => skill.name);
    const jobDescription = [
      application.job.title,
      application.job.description,
      application.job.requirements,
    ]
      .filter((value): value is string => Boolean(value?.trim()))
      .join('\n')
      .slice(0, 100_000);
    let match: Awaited<ReturnType<CvAnalysisClient['calculateMatch']>>;
    try {
      match = await this.ai.calculateMatch(
        {
          studentId: application.studentId,
          jobId: application.jobId,
          studentSkills: analysis.skills.map(({ skill }) => skill.name),
          requiredSkills,
          preferredSkills,
          jobDescription,
          includeSemantic: false,
        },
        AbortSignal.timeout(9000),
      );
    } catch (error) {
      if (!(error instanceof AnalysisFailure)) throw error;
      this.logger.warn(`Application match calculation failed: ${error.code}`);
      await saveResult({
        ...sourceProvenance,
        status: JobMatchStatus.FAILED,
        requirementsSource: JobMatchRequirementsSource.NONE,
        score: null,
        skillScore: null,
        semanticScore: null,
        matchedSkills: [],
        missingSkills: [],
        supportingEvidence: [],
        explanation: `The match service failed with ${error.code}; no score was calculated. An employer may retry after service recovery.`,
        engineVersion: 'rule-based-v2',
        errorCode: error.code,
      });
      return;
    }

    const matched = new Set(
      match.matchedSkills.map((skill) => skill.toLocaleLowerCase()),
    );
    const projectTexts = jsonStringList(analysis.summary, 'projects');
    const experienceTexts = jsonStringList(analysis.summary, 'experience');
    const supportingEvidence = analysis.skills
      .filter(({ skill }) => matched.has(skill.name.toLocaleLowerCase()))
      .flatMap(({ evidence, skill }) => {
        const project = projectTexts.find((text) =>
          text.toLocaleLowerCase().includes(skill.name.toLocaleLowerCase()),
        );
        const experience = experienceTexts.find((text) =>
          text.toLocaleLowerCase().includes(skill.name.toLocaleLowerCase()),
        );
        return [
          ...(evidence
            ? [
                {
                  skill: skill.name,
                  source: 'CV_SKILL',
                  excerpt: evidence.slice(0, 300),
                },
              ]
            : []),
          ...(project
            ? [
                {
                  skill: skill.name,
                  source: 'PROJECT',
                  excerpt: project.slice(0, 300),
                },
              ]
            : []),
          ...(experience
            ? [
                {
                  skill: skill.name,
                  source: 'EXPERIENCE',
                  excerpt: experience.slice(0, 300),
                },
              ]
            : []),
        ];
      });
    const requirementsSource =
      match.requirementsSource === 'STRUCTURED'
        ? JobMatchRequirementsSource.STRUCTURED
        : match.requirementsSource === 'DESCRIPTION_INFERRED'
          ? JobMatchRequirementsSource.DESCRIPTION_INFERRED
          : JobMatchRequirementsSource.NONE;

    await saveResult({
      status:
        match.calculationStatus === 'COMPLETED'
          ? JobMatchStatus.COMPLETED
          : JobMatchStatus.UNAVAILABLE,
      requirementsSource,
      score: match.score,
      skillScore: match.skillScore,
      semanticScore: match.semanticScore,
      matchedSkills: match.matchedSkills as Prisma.InputJsonValue,
      missingSkills: match.missingSkills as Prisma.InputJsonValue,
      supportingEvidence: supportingEvidence as Prisma.InputJsonValue,
      explanation: match.explanation,
      engineVersion: match.engineVersion,
      errorCode: match.errorCode,
      ...sourceProvenance,
    });
  }

  async recalculateApplicationMatch(
    userId: string,
    applicationId: string,
    userRole: UserRole,
  ) {
    await this.getApplicationById(userId, applicationId, userRole);
    if (!this.ai) {
      throw new ServiceUnavailableException({
        code: 'AI_MATCH_UNAVAILABLE',
        message: 'The application matching service is not configured.',
      });
    }
    await this.recordApplicationMatch(applicationId);
    return this.db.client.jobMatch.findUnique({
      where: { applicationId },
      select: applicationMatchSelect,
    });
  }

  async withdrawApplication(
    studentUserId: string,
    applicationId: string,
    dto: WithdrawApplicationDto,
  ) {
    const student = await this.getStudentProfile(studentUserId);

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        student: true,
        job: {
          include: {
            company: {
              include: {
                employers: {
                  select: { userId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (application.studentId !== student.id) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to withdraw this application',
      });
    }

    if (application.status === ApplicationStatus.INTERVIEW) {
      throw new BadRequestException({
        code: 'CANNOT_WITHDRAW_ACTIVE_INTERVIEW',
        message:
          'Applications with active or scheduled interviews cannot be withdrawn directly. Please decline or cancel the interview first.',
      });
    }

    const isValidTransition = canTransitionApplication(
      application.status,
      ApplicationStatus.WITHDRAWN,
      UserRole.STUDENT,
    );

    if (!isValidTransition) {
      throw new BadRequestException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot withdraw application from ${application.status} status`,
      });
    }

    return this.db.client.$transaction(async (tx) => {
      // Atomic conditional update
      const updateResult = await tx.application.updateMany({
        where: {
          id: applicationId,
          studentId: student.id,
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
          updatedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Application status has changed or cannot be withdrawn',
        });
      }

      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.WITHDRAWN,
          reason: dto.reason ?? 'Withdrawn by student.',
          changedById: studentUserId,
        },
      });

      const updated = await tx.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      const employerUserIds = application.job.company.employers.map(
        (e) => e.userId,
      );
      for (const employerUserId of employerUserIds) {
        await tx.notification.create({
          data: {
            userId: employerUserId,
            type: NotificationType.APPLICATION_WITHDRAWN,
            title: 'Application Withdrawn',
            body: `${student.fullName} has withdrawn their application for ${application.job.title}.`,
            data: {
              jobId: application.job.id,
              applicationId,
            },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: studentUserId,
          action: 'APPLICATION_WITHDRAWN',
          entity: 'Application',
          entityId: applicationId,
          metadata: {
            previousStatus: application.status,
            newStatus: ApplicationStatus.WITHDRAWN,
            reason: dto.reason ?? null,
          },
        },
      });

      return updated;
    });
  }

  async getMyApplications(
    studentUserId: string,
    query: QueryMyApplicationsDto,
  ) {
    const student = await this.getStudentProfile(studentUserId);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = {
      studentId: student.id,
    };

    if (query.status) {
      where.status = query.status;
    }

    const [total, data] = await Promise.all([
      this.db.client.application.count({ where }),
      this.db.client.application.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { submittedAt: 'desc' },
        include: {
          job: {
            include: {
              company: true,
              category: true,
            },
          },
          cv: { select: cvAttachmentSelect },
          history: {
            orderBy: { createdAt: 'desc' },
          },
          interviews: {
            orderBy: { scheduledAt: 'desc' },
          },
        },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  private async ownedDeclinedApplication(
    studentUserId: string,
    applicationId: string,
  ) {
    const student = await this.getStudentProfile(studentUserId);
    const application = await this.db.client.application.findFirst({
      where: { id: applicationId, studentId: student.id },
      include: {
        cv: { select: { id: true, deletedAt: true } },
        student: {
          include: {
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
        job: {
          include: {
            company: { select: { name: true } },
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
        history: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found.',
      });
    }
    if (
      application.status !== ApplicationStatus.REJECTED &&
      application.status !== ApplicationStatus.DECLINED
    ) {
      throw new BadRequestException({
        code: 'APPLICATION_NOT_DECLINED',
        message:
          'AI rejection analysis is available only after an application is declined.',
      });
    }
    if (!application.cv || application.cv.deletedAt) {
      throw new BadRequestException({
        code: 'SUBMITTED_CV_REQUIRED',
        message: 'The application does not have an attached submitted CV.',
      });
    }
    return application;
  }

  async startRejectionAnalysis(
    studentUserId: string,
    applicationId: string,
    dto: RejectionAnalysisDto,
  ) {
    const application = await this.ownedDeclinedApplication(
      studentUserId,
      applicationId,
    );
    const provider =
      this.config?.get<string>('CV_ANALYSIS_PROVIDER', 'mock') ?? 'mock';
    const model =
      provider === 'mock'
        ? 'mock-keyword'
        : this.config?.get<string>('CV_ANALYSIS_MODEL');
    const validModel =
      typeof model === 'string' &&
      model.length <= 120 &&
      (provider === 'groq'
        ? /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)?$/
        : /^[A-Za-z0-9._-]+$/
      ).test(model);
    if (
      !this.ai ||
      !['mock', 'gemini', 'groq'].includes(provider) ||
      !validModel
    ) {
      throw new ServiceUnavailableException({
        code: 'AI_CONFIGURATION_ERROR',
        message: 'AI rejection analysis is temporarily unavailable.',
      });
    }
    if (provider !== 'mock' && dto.consentToExternalProcessing !== true) {
      throw new BadRequestException({
        code: 'AI_CONSENT_REQUIRED',
        message: 'Explicit consent is required for external AI processing.',
      });
    }

    let analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
    });
    if (!analysis || analysis.status === 'FAILED') {
      const latestCvAnalysis = await this.db.client.cvAnalysis.findFirst({
        where: {
          cvId: application.cv!.id,
          status: { in: ['QUEUED', 'PROCESSING', 'COMPLETED'] },
        },
        orderBy: [{ createdAt: 'desc' }],
      });
      const cvAnalysis =
        latestCvAnalysis &&
        (latestCvAnalysis.status === 'COMPLETED'
          ? latestCvAnalysis.summary !== null
          : latestCvAnalysis.provider === provider &&
            (provider === 'mock' ||
              latestCvAnalysis.externalConsentAt !== null))
          ? latestCvAnalysis
          : null;
      const cvAnalysisId =
        cvAnalysis?.id ??
        (
          await this.db.client.cvAnalysis.create({
            data: {
              cvId: application.cv!.id,
              provider,
              model,
              requestedAt: new Date(),
              externalConsentAt:
                provider !== 'mock' && dto.consentToExternalProcessing
                  ? new Date()
                  : null,
            },
            select: { id: true },
          })
        ).id;
      const data = {
        cvId: application.cv!.id,
        cvAnalysisId,
        locale: dto.locale ?? 'en',
        consentToExternalProcessing: dto.consentToExternalProcessing === true,
        status: cvAnalysis?.status ?? ('QUEUED' as const),
        result: Prisma.JsonNull,
        progress: Prisma.JsonNull,
        errorCode: null,
      };
      analysis = analysis
        ? await this.db.client.rejectionAnalysis.update({
            where: { id: analysis.id },
            data,
          })
        : await this.db.client.rejectionAnalysis.create({
            data: { applicationId, ...data },
          });
    }
    return this.getRejectionAnalysis(studentUserId, applicationId);
  }

  async getRejectionAnalysis(studentUserId: string, applicationId: string) {
    const application = await this.ownedDeclinedApplication(
      studentUserId,
      applicationId,
    );
    let submittedCvSnapshot: unknown = null;
    let analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
    });
    if (!analysis) {
      throw new NotFoundException({
        code: 'REJECTION_ANALYSIS_NOT_FOUND',
        message: 'Request AI rejection analysis first.',
      });
    }

    if (analysis.cvAnalysisId) {
      const cvAnalysis = await this.db.client.cvAnalysis.findUnique({
        where: { id: analysis.cvAnalysisId },
        select: { status: true, summary: true, errorCode: true },
      });
      submittedCvSnapshot = cvAnalysis?.summary ?? null;
      if (cvAnalysis?.status === 'FAILED') {
        analysis = await this.db.client.rejectionAnalysis.update({
          where: { id: analysis.id },
          data: {
            status: 'FAILED',
            errorCode: cvAnalysis.errorCode ?? 'AI_UNAVAILABLE',
          },
        });
      } else if (
        cvAnalysis?.status === 'COMPLETED' &&
        cvAnalysis.summary &&
        !analysis.result
      ) {
        const summary = cvAnalysis.summary as {
          skills?: { name: string }[];
          experience?: string[];
        };
        const cvSkills = (summary.skills ?? [])
          .map((item) => item.name)
          .filter((name, index, values) => values.indexOf(name) === index);
        const requiredSkills = application.job.skills
          .filter((item) => item.required)
          .map((item) => item.skill.name);
        const preferredSkills = application.job.skills
          .filter((item) => !item.required)
          .map((item) => item.skill.name);

        try {
          const match = await this.ai!.calculateMatch({
            studentId: application.studentId,
            jobId: application.jobId,
            studentSkills: cvSkills,
            requiredSkills,
            preferredSkills,
            studentExperience: (summary.experience ?? []).join('\n'),
            jobDescription: application.job.description.slice(0, 100000),
            includeSemantic: true,
          });
          if (match.score === null) {
            throw new AnalysisFailure('JOB_REQUIREMENTS_MISSING');
          }
          const advice = await this.ai!.adviseJobFit({
            studentSkills: cvSkills.slice(0, 100),
            studentHeadline:
              application.student.headline?.slice(0, 300) ?? null,
            studentCareerGoal:
              application.student.careerGoal?.slice(0, 2000) ?? null,
            studentExperienceSummary:
              (summary.experience ?? []).join('\n').slice(0, 6000) || null,
            jobTitle: application.job.title.slice(0, 240),
            jobDescription: application.job.description.slice(0, 12000),
            requiredSkills: requiredSkills.slice(0, 100),
            preferredSkills: preferredSkills.slice(0, 100),
            matchedSkills: match.matchedSkills.slice(0, 100),
            missingSkills: match.missingSkills.slice(0, 100),
            matchScore: match.score,
            consentToExternalProcessing: analysis.consentToExternalProcessing,
            locale: analysis.locale === 'vi' ? 'vi' : 'en',
          });
          analysis = await this.db.client.rejectionAnalysis.update({
            where: { id: analysis.id },
            data: {
              status: 'COMPLETED',
              result: {
                summary: advice.summary,
                strengths: advice.strengths,
                gaps: advice.gaps,
                actionPlan: advice.actionPlan,
                matchedSkills: match.matchedSkills,
                missingSkills: match.missingSkills,
                matchScore: match.score,
                submittedCvId: application.cv!.id,
                provider: advice.provider,
                model: advice.model,
                advisoryOnly: true,
              },
              errorCode: null,
            },
          });
        } catch (error) {
          if (error instanceof AnalysisFailure) {
            analysis = await this.db.client.rejectionAnalysis.update({
              where: { id: analysis.id },
              data: { status: 'FAILED', errorCode: error.code },
            });
          } else {
            throw error;
          }
        }
      } else if (cvAnalysis) {
        analysis = await this.db.client.rejectionAnalysis.update({
          where: { id: analysis.id },
          data: {
            status: cvAnalysis.status,
            errorCode: cvAnalysis.errorCode,
          },
        });
      }
    }
    return { ...analysis, submittedCvSnapshot };
  }

  async updateRejectionProgress(
    studentUserId: string,
    applicationId: string,
    completedActionIds: string[],
  ) {
    await this.ownedDeclinedApplication(studentUserId, applicationId);
    const analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
    });
    if (!analysis) {
      throw new NotFoundException({
        code: 'REJECTION_ANALYSIS_NOT_FOUND',
        message: 'Request AI rejection analysis first.',
      });
    }
    const ids = [...new Set(completedActionIds)].slice(0, 100);
    const result =
      typeof analysis.result === 'object' && analysis.result !== null
        ? (analysis.result as { actionPlan?: unknown })
        : null;
    const actionPlan = Array.isArray(result?.actionPlan)
      ? result.actionPlan
      : [];
    if (
      ids.some((id) => !/^\d{1,2}$/.test(id) || Number(id) >= actionPlan.length)
    ) {
      throw new BadRequestException({
        code: 'INVALID_REJECTION_PROGRESS',
        message: 'Progress must reference an action in the generated plan.',
      });
    }
    return this.db.client.rejectionAnalysis.update({
      where: { id: analysis.id },
      data: { progress: { completedActionIds: ids } },
    });
  }

  private buildImprovementContext(
    application: Awaited<
      ReturnType<ApplicationsService['ownedDeclinedApplication']>
    >,
    analysis: {
      locale: string;
      consentToExternalProcessing: boolean;
      cvAnalysis: { summary: Prisma.JsonValue | null } | null;
    },
  ): ImprovementGenerationRequest {
    const cvSummary = jsonObject(analysis.cvAnalysis?.summary ?? null);
    if (!cvSummary) {
      throw new BadRequestException({
        code: 'SUBMITTED_CV_ANALYSIS_REQUIRED',
        message: 'The submitted CV analysis is not available yet.',
      });
    }

    const profileProjects = jsonObjectList(application.student.projects)
      .slice(0, 20)
      .flatMap((project, index) => {
        const title = textValue(project.name, 200);
        if (!title) return [];
        return [
          {
            sourceId: `profile-${index}`,
            source: 'PROFILE' as const,
            title,
            description: textValue(project.description, 2000) ?? '',
            technologies: [],
          },
        ];
      });
    const submittedCvProjects = jsonStringList(
      analysis.cvAnalysis?.summary ?? null,
      'projects',
    )
      .slice(0, 20)
      .map((project, index) => {
        const separator = project.indexOf(':');
        return {
          sourceId: `submitted-cv-${index}`,
          source: 'SUBMITTED_CV' as const,
          title: (separator > 0 ? project.slice(0, separator) : project)
            .trim()
            .slice(0, 200),
          description: project.slice(0, 2000),
          technologies: [],
        };
      })
      .filter(({ title }) => title.length > 0);

    const profileLines = (
      value: Prisma.JsonValue,
      fields: string[],
      maxItems: number,
    ) =>
      jsonObjectList(value)
        .slice(0, maxItems)
        .map((entry) =>
          fields
            .map((field) => textValue(entry[field], 300))
            .filter((part): part is string => part !== null)
            .join(' — ')
            .slice(0, 1000),
        )
        .filter((line) => line.length > 0);
    const cvSkillEntries = Array.isArray(cvSummary.skills)
      ? cvSummary.skills
          .filter(
            (item): item is Prisma.JsonObject =>
              item !== null && typeof item === 'object' && !Array.isArray(item),
          )
          .map((item) => textValue(item.name, 100))
          .filter((name): name is string => name !== null)
          .slice(0, 100)
      : [];
    const feedback = application.history.find(
      (entry) =>
        (entry.toStatus === ApplicationStatus.REJECTED ||
          entry.toStatus === ApplicationStatus.DECLINED) &&
        entry.reason?.trim(),
    )?.reason;

    return {
      student: {
        fullName: application.student.fullName.slice(0, 120),
        headline: application.student.headline?.slice(0, 160) ?? null,
        careerGoal: application.student.careerGoal?.slice(0, 2000) ?? null,
        confirmedSkills: application.student.skills
          .map(({ skill }) => skill.name)
          .slice(0, 100),
        education: profileLines(
          application.student.education,
          [
            'institution',
            'qualification',
            'fieldOfStudy',
            'startDate',
            'endDate',
            'description',
          ],
          20,
        ),
        experience: profileLines(
          application.student.experience,
          ['title', 'employer', 'startDate', 'endDate', 'description'],
          20,
        ),
        projects: [...profileProjects, ...submittedCvProjects].slice(0, 40),
        certificates: jsonStringList(
          analysis.cvAnalysis?.summary ?? null,
          'certificates',
        ).slice(0, 20),
      },
      submittedCv: {
        skills: cvSkillEntries,
        education: jsonStringList(
          analysis.cvAnalysis?.summary ?? null,
          'education',
        ).slice(0, 20),
        experience: jsonStringList(
          analysis.cvAnalysis?.summary ?? null,
          'experience',
        ).slice(0, 20),
        projects: jsonStringList(
          analysis.cvAnalysis?.summary ?? null,
          'projects',
        ).slice(0, 20),
        certificates: jsonStringList(
          analysis.cvAnalysis?.summary ?? null,
          'certificates',
        ).slice(0, 20),
        careerGoal: textValue(cvSummary.careerGoal, 2000),
      },
      job: {
        title: application.job.title.slice(0, 240),
        companyName: application.job.company.name.slice(0, 200),
        description: application.job.description.slice(0, 12000),
        requiredSkills: application.job.skills
          .filter(({ required }) => required)
          .map(({ skill }) => skill.name)
          .slice(0, 100),
        preferredSkills: application.job.skills
          .filter(({ required }) => !required)
          .map(({ skill }) => skill.name)
          .slice(0, 100),
      },
      rejectionFeedback: feedback?.slice(0, 2000) ?? null,
      locale: analysis.locale === 'vi' ? 'vi' : 'en',
      consentToExternalProcessing: analysis.consentToExternalProcessing,
      correlationId: randomUUID(),
    };
  }

  async getRejectionImprovements(studentUserId: string, applicationId: string) {
    await this.ownedDeclinedApplication(studentUserId, applicationId);
    const analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
      include: {
        improvementTasks: {
          orderBy: { createdAt: 'asc' },
          include: { versions: { orderBy: { version: 'desc' } } },
        },
      },
    });
    if (!analysis) {
      throw new NotFoundException({
        code: 'REJECTION_ANALYSIS_NOT_FOUND',
        message: 'Request AI rejection analysis first.',
      });
    }
    return analysis.improvementTasks;
  }

  async generateRejectionImprovement(
    studentUserId: string,
    applicationId: string,
    type: RejectionImprovementType,
  ) {
    const application = await this.ownedDeclinedApplication(
      studentUserId,
      applicationId,
    );
    const submittedCv = application.cv;
    if (!submittedCv || submittedCv.deletedAt) {
      throw new BadRequestException({
        code: 'SUBMITTED_CV_REQUIRED',
        message: 'The application does not have an attached submitted CV.',
      });
    }
    const analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
      include: { cvAnalysis: true },
    });
    if (!analysis || analysis.status !== CvAnalysisStatus.COMPLETED) {
      throw new BadRequestException({
        code: 'REJECTION_ANALYSIS_REQUIRED',
        message: 'Complete rejection analysis before generating drafts.',
      });
    }
    if (
      analysis.cvId !== submittedCv.id ||
      analysis.cvAnalysis?.cvId !== submittedCv.id
    ) {
      throw new ConflictException({
        code: 'SUBMITTED_CV_ANALYSIS_MISMATCH',
        message:
          'The analysis does not match the CV submitted for this application.',
      });
    }
    if (!this.ai) {
      throw new ServiceUnavailableException({
        code: 'AI_UNAVAILABLE',
        message: 'AI draft generation is temporarily unavailable.',
      });
    }
    const context = this.buildImprovementContext(application, analysis);

    const now = new Date();
    const leaseExpiresAt = new Date(now.getTime() + 70_000);
    let task: { id: string; generationVersion: number; currentVersion: number };
    const taskKey = type;
    const existing = await this.db.client.rejectionImprovementTask.findUnique({
      where: {
        analysisId_taskKey: { analysisId: analysis.id, taskKey },
      },
    });
    if (
      existing?.status === 'GENERATING' &&
      existing.leaseExpiresAt &&
      existing.leaseExpiresAt > now
    ) {
      throw new ConflictException({
        code: 'IMPROVEMENT_GENERATION_IN_PROGRESS',
        message: 'This improvement preview is already being generated.',
      });
    }
    if (!existing) {
      try {
        task = await this.db.client.rejectionImprovementTask.create({
          data: {
            analysisId: analysis.id,
            taskKey,
            type,
            status: 'GENERATING',
            generationVersion: 1,
            leaseExpiresAt,
          },
          select: { id: true, generationVersion: true, currentVersion: true },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException({
            code: 'IMPROVEMENT_GENERATION_IN_PROGRESS',
            message: 'This improvement preview is already being generated.',
          });
        }
        throw error;
      }
    } else {
      const claimed = await this.db.client.rejectionImprovementTask.updateMany({
        where: {
          id: existing.id,
          generationVersion: existing.generationVersion,
          OR: [
            { status: { not: 'GENERATING' } },
            { leaseExpiresAt: null },
            { leaseExpiresAt: { lte: now } },
          ],
        },
        data: {
          status: 'GENERATING',
          generationVersion: { increment: 1 },
          leaseExpiresAt,
          errorCode: null,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'IMPROVEMENT_GENERATION_IN_PROGRESS',
          message: 'This improvement preview is already being generated.',
        });
      }
      const updatedTask =
        await this.db.client.rejectionImprovementTask.findUniqueOrThrow({
          where: { id: existing.id },
          select: { id: true, generationVersion: true, currentVersion: true },
        });
      task = updatedTask;
    }

    try {
      const generated =
        type === RejectionImprovementType.CV
          ? await this.ai.generateCvImprovement(context)
          : type === RejectionImprovementType.STAR
            ? await this.ai.generateStarExamples(context)
            : await this.ai.generateCoverLetter(context);
      return await this.db.client.$transaction(async (transaction) => {
        const current = await transaction.rejectionImprovementTask.findUnique({
          where: { id: task.id },
          select: {
            generationVersion: true,
            currentVersion: true,
            status: true,
          },
        });
        if (
          !current ||
          current.generationVersion !== task.generationVersion ||
          current.status !== 'GENERATING'
        ) {
          throw new ConflictException({
            code: 'IMPROVEMENT_GENERATION_SUPERSEDED',
            message: 'A newer improvement preview request replaced this one.',
          });
        }
        const version = current.currentVersion + 1;
        const claimed = await transaction.rejectionImprovementTask.updateMany({
          where: {
            id: task.id,
            generationVersion: task.generationVersion,
            currentVersion: current.currentVersion,
            status: 'GENERATING',
          },
          data: {
            status: 'PREVIEW_READY',
            currentVersion: version,
            leaseExpiresAt: null,
            errorCode: null,
          },
        });
        if (claimed.count !== 1) {
          throw new ConflictException({
            code: 'IMPROVEMENT_GENERATION_SUPERSEDED',
            message: 'A newer improvement preview request replaced this one.',
          });
        }
        const createdVersion =
          await transaction.rejectionImprovementVersion.create({
            data: {
              taskId: task.id,
              version,
              content: JSON.parse(
                JSON.stringify(generated),
              ) as Prisma.InputJsonValue,
              status: 'PREVIEW_READY',
            },
          });
        return createdVersion;
      });
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        await this.db.client.rejectionImprovementTask.updateMany({
          where: {
            id: task.id,
            generationVersion: task.generationVersion,
            status: 'GENERATING',
          },
          data: {
            status: 'FAILED',
            leaseExpiresAt: null,
            errorCode: error.code,
          },
        });
        if (error.code === 'AI_CONSENT_REQUIRED') {
          throw new BadRequestException({
            code: error.code,
            message:
              'Consent is required before using an external AI provider.',
          });
        }
        throw new ServiceUnavailableException({
          code: error.code,
          message:
            'The improvement preview could not be generated. Please retry.',
        });
      }
      throw error;
    }
  }

  async updateRejectionImprovementDraft(
    studentUserId: string,
    applicationId: string,
    type: RejectionImprovementType,
    version: number,
    dto: UpdateRejectionImprovementDraftDto,
  ) {
    const analysis = await this.getOwnedRejectionAnalysis(
      studentUserId,
      applicationId,
    );
    const task = await this.db.client.rejectionImprovementTask.findUnique({
      where: { analysisId_taskKey: { analysisId: analysis.id, taskKey: type } },
    });
    const draft = task
      ? await this.db.client.rejectionImprovementVersion.findFirst({
          where: { taskId: task.id, version },
        })
      : null;
    if (!task || !draft) {
      throw new NotFoundException({ code: 'IMPROVEMENT_VERSION_NOT_FOUND' });
    }
    if (
      task.status !== 'PREVIEW_READY' ||
      draft.status !== 'PREVIEW_READY' ||
      draft.version !== task.currentVersion
    ) {
      throw new ConflictException({
        code: 'IMPROVEMENT_DRAFT_NOT_EDITABLE',
        message: 'Only an unapproved preview can be edited.',
      });
    }
    if (JSON.stringify(dto.content).length > 15_000) {
      throw new BadRequestException({ code: 'IMPROVEMENT_DRAFT_TOO_LARGE' });
    }
    this.validateImprovementDraft(type, dto.content);
    this.validateImprovementSourceLinks(type, draft.content, dto.content);
    const updated = await this.db.client.rejectionImprovementVersion.updateMany(
      {
        where: { id: draft.id, status: 'PREVIEW_READY' },
        data: {
          editedContent: JSON.parse(
            JSON.stringify(dto.content),
          ) as Prisma.InputJsonValue,
        },
      },
    );
    if (updated.count !== 1) {
      throw new ConflictException({
        code: 'IMPROVEMENT_DRAFT_NOT_EDITABLE',
        message: 'Only an unapproved preview can be edited.',
      });
    }
    return this.db.client.rejectionImprovementVersion.findUniqueOrThrow({
      where: { id: draft.id },
    });
  }

  async approveRejectionImprovement(
    studentUserId: string,
    applicationId: string,
    type: RejectionImprovementType,
    version: number,
  ) {
    const analysis = await this.getOwnedRejectionAnalysis(
      studentUserId,
      applicationId,
    );
    const task = await this.db.client.rejectionImprovementTask.findUnique({
      where: { analysisId_taskKey: { analysisId: analysis.id, taskKey: type } },
    });
    const draft = task
      ? await this.db.client.rejectionImprovementVersion.findFirst({
          where: { taskId: task.id, version },
        })
      : null;
    if (!task || !draft) {
      throw new NotFoundException({ code: 'IMPROVEMENT_VERSION_NOT_FOUND' });
    }
    if (
      draft.status !== 'PREVIEW_READY' ||
      draft.version !== task.currentVersion
    ) {
      throw new ConflictException({
        code: 'IMPROVEMENT_VERSION_NOT_APPROVABLE',
        message: 'Only a generated preview can be approved.',
      });
    }
    const approvedContent = jsonObject(draft.editedContent ?? draft.content);
    if (!approvedContent) {
      throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
    }
    this.validateImprovementDraft(type, approvedContent);
    this.validateImprovementSourceLinks(type, draft.content, approvedContent);
    return this.db.client.$transaction(async (transaction) => {
      const taskUpdated = await transaction.rejectionImprovementTask.updateMany(
        {
          where: {
            id: task.id,
            currentVersion: version,
            status: 'PREVIEW_READY',
          },
          data: { status: 'APPROVED', leaseExpiresAt: null, errorCode: null },
        },
      );
      if (taskUpdated.count !== 1) {
        throw new ConflictException({
          code: 'IMPROVEMENT_VERSION_NOT_APPROVABLE',
          message: 'Only a generated preview can be approved.',
        });
      }
      const updated = await transaction.rejectionImprovementVersion.updateMany({
        where: { id: draft.id, status: 'PREVIEW_READY' },
        data: { status: 'APPROVED', approvedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException({
          code: 'IMPROVEMENT_VERSION_NOT_APPROVABLE',
          message: 'Only a generated preview can be approved.',
        });
      }
      return transaction.rejectionImprovementVersion.findUniqueOrThrow({
        where: { id: draft.id },
      });
    });
  }

  async completeRejectionImprovement(
    studentUserId: string,
    applicationId: string,
    type: RejectionImprovementType,
    version: number,
  ) {
    const analysis = await this.getOwnedRejectionAnalysis(
      studentUserId,
      applicationId,
    );
    const task = await this.db.client.rejectionImprovementTask.findUnique({
      where: { analysisId_taskKey: { analysisId: analysis.id, taskKey: type } },
    });
    const draft = task
      ? await this.db.client.rejectionImprovementVersion.findFirst({
          where: { taskId: task.id, version },
        })
      : null;
    if (!task || !draft) {
      throw new NotFoundException({ code: 'IMPROVEMENT_VERSION_NOT_FOUND' });
    }
    if (
      task.status !== 'APPROVED' ||
      draft.status !== 'APPROVED' ||
      draft.version !== task.currentVersion
    ) {
      throw new ConflictException({
        code: 'IMPROVEMENT_VERSION_NOT_APPROVED',
        message: 'Approve this preview before marking it complete.',
      });
    }
    return this.db.client.$transaction(async (transaction) => {
      const taskUpdated = await transaction.rejectionImprovementTask.updateMany(
        {
          where: {
            id: task.id,
            currentVersion: version,
            status: 'APPROVED',
          },
          data: { status: 'COMPLETED', leaseExpiresAt: null },
        },
      );
      if (taskUpdated.count !== 1) {
        throw new ConflictException({
          code: 'IMPROVEMENT_VERSION_NOT_APPROVED',
          message: 'Approve this preview before marking it complete.',
        });
      }
      const updated = await transaction.rejectionImprovementVersion.updateMany({
        where: { id: draft.id, status: 'APPROVED' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new ConflictException({
          code: 'IMPROVEMENT_VERSION_NOT_APPROVED',
          message: 'Approve this preview before marking it complete.',
        });
      }
      return transaction.rejectionImprovementVersion.findUniqueOrThrow({
        where: { id: draft.id },
      });
    });
  }

  private async getOwnedRejectionAnalysis(
    studentUserId: string,
    applicationId: string,
  ) {
    await this.ownedDeclinedApplication(studentUserId, applicationId);
    const analysis = await this.db.client.rejectionAnalysis.findUnique({
      where: { applicationId },
    });
    if (!analysis) {
      throw new NotFoundException({
        code: 'REJECTION_ANALYSIS_NOT_FOUND',
        message: 'Request AI rejection analysis first.',
      });
    }
    return analysis;
  }

  private validateImprovementDraft(
    type: RejectionImprovementType,
    content: Record<string, unknown>,
  ) {
    const hasMetadata = (allowedKeys: string[]) =>
      typeof content.provider === 'string' &&
      content.provider.length <= 120 &&
      typeof content.model === 'string' &&
      content.model.length <= 120 &&
      content.advisoryOnly === true &&
      Object.keys(content).every((key) => allowedKeys.includes(key));
    const strings = (value: unknown, maxItems: number, maxLength: number) =>
      Array.isArray(value) &&
      value.length <= maxItems &&
      value.every(
        (item) =>
          typeof item === 'string' &&
          item.trim().length > 0 &&
          item.length <= maxLength,
      );
    if (type === RejectionImprovementType.COVER_LETTER) {
      if (
        !hasMetadata([
          'content',
          'missingInformation',
          'provider',
          'model',
          'advisoryOnly',
        ]) ||
        typeof content.content !== 'string' ||
        !content.content.trim() ||
        content.content.length > 5000 ||
        !strings(content.missingInformation, 8, 400)
      ) {
        throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
      }
      return;
    }
    if (type === RejectionImprovementType.CV) {
      if (
        !hasMetadata([
          'professionalSummary',
          'projectOrder',
          'projectRewrites',
          'featuredSkills',
          'missingInformation',
          'provider',
          'model',
          'advisoryOnly',
        ]) ||
        typeof content.professionalSummary !== 'string' ||
        !content.professionalSummary.trim() ||
        content.professionalSummary.length > 1200 ||
        !strings(content.projectOrder, 40, 64) ||
        !strings(content.featuredSkills, 20, 400) ||
        !strings(content.missingInformation, 8, 400) ||
        !Array.isArray(content.projectRewrites) ||
        content.projectRewrites.length > 40 ||
        !content.projectRewrites.every(
          (rewrite) =>
            rewrite !== null &&
            typeof rewrite === 'object' &&
            !Array.isArray(rewrite) &&
            typeof (rewrite as Record<string, unknown>).sourceId === 'string' &&
            typeof (rewrite as Record<string, unknown>).description ===
              'string' &&
            ((rewrite as Record<string, unknown>).description as string).trim()
              .length > 0 &&
            ((rewrite as Record<string, unknown>).description as string)
              .length <= 400,
        )
      ) {
        throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
      }
      return;
    }
    if (
      !hasMetadata([
        'examples',
        'missingInformation',
        'provider',
        'model',
        'advisoryOnly',
      ]) ||
      !Array.isArray(content.examples) ||
      content.examples.length === 0 ||
      content.examples.length > 3 ||
      !content.examples.every(
        (example) =>
          example !== null &&
          typeof example === 'object' &&
          !Array.isArray(example) &&
          ['sourceId', 'situation', 'task', 'action', 'result'].every(
            (key) =>
              typeof (example as Record<string, unknown>)[key] === 'string' &&
              ((example as Record<string, unknown>)[key] as string).trim()
                .length > 0 &&
              ((example as Record<string, unknown>)[key] as string).length <=
                400,
          ) &&
          strings(
            (example as Record<string, unknown>).missingInformation,
            5,
            400,
          ),
      ) ||
      !strings(content.missingInformation, 8, 400)
    ) {
      throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
    }
  }

  private validateImprovementSourceLinks(
    type: RejectionImprovementType,
    original: Prisma.JsonValue,
    edited: Record<string, unknown>,
  ) {
    const source = jsonObject(original);
    if (!source) {
      throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
    }
    if (
      edited.provider !== source.provider ||
      edited.model !== source.model ||
      edited.advisoryOnly !== source.advisoryOnly
    ) {
      throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_DRAFT' });
    }
    const isUniqueSubset = (value: unknown, allowed: Set<string>) =>
      Array.isArray(value) &&
      value.every((item) => typeof item === 'string' && allowed.has(item)) &&
      new Set(value).size === value.length;

    if (type === RejectionImprovementType.CV) {
      const projectIds = new Set(
        Array.isArray(source.projectOrder)
          ? source.projectOrder.filter(
              (item): item is string => typeof item === 'string',
            )
          : [],
      );
      const originalRewriteIds = new Set(
        Array.isArray(source.projectRewrites)
          ? source.projectRewrites.flatMap((item) =>
              item &&
              typeof item === 'object' &&
              !Array.isArray(item) &&
              typeof item.sourceId === 'string'
                ? [item.sourceId]
                : [],
            )
          : [],
      );
      const originalFeaturedSkills = new Set(
        Array.isArray(source.featuredSkills)
          ? source.featuredSkills.filter(
              (item): item is string => typeof item === 'string',
            )
          : [],
      );
      const editedRewriteIds = Array.isArray(edited.projectRewrites)
        ? edited.projectRewrites.map((item) =>
            item && typeof item === 'object' && !Array.isArray(item)
              ? item.sourceId
              : null,
          )
        : null;
      if (
        !isUniqueSubset(edited.projectOrder, projectIds) ||
        !isUniqueSubset(editedRewriteIds, originalRewriteIds) ||
        !isUniqueSubset(edited.featuredSkills, originalFeaturedSkills)
      ) {
        throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_SOURCE' });
      }
      return;
    }
    if (type === RejectionImprovementType.STAR) {
      const sourceIds = new Set(
        Array.isArray(source.examples)
          ? source.examples.flatMap((item) =>
              item &&
              typeof item === 'object' &&
              !Array.isArray(item) &&
              typeof item.sourceId === 'string'
                ? [item.sourceId]
                : [],
            )
          : [],
      );
      const editedIds = Array.isArray(edited.examples)
        ? edited.examples.map((item) =>
            item && typeof item === 'object' && !Array.isArray(item)
              ? item.sourceId
              : null,
          )
        : null;
      if (!isUniqueSubset(editedIds, sourceIds)) {
        throw new BadRequestException({ code: 'INVALID_IMPROVEMENT_SOURCE' });
      }
    }
  }

  async getApplicationById(
    userId: string,
    applicationId: string,
    userRole: UserRole,
  ) {
    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        student: {
          include: {
            user: {
              select: { id: true, email: true },
            },
            skills: { include: { skill: true } },
          },
        },
        job: {
          include: {
            company: {
              include: {
                employers: { select: { userId: true } },
              },
            },
            category: true,
            skills: { include: { skill: true } },
          },
        },
        match: { select: applicationMatchSelect },
        cv: { select: { ...cvAttachmentSelect, deletedAt: true } },
        history: {
          orderBy: { createdAt: 'asc' },
        },
        interviews: {
          orderBy: { scheduledAt: 'desc' },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    // Role-based access control
    if (userRole === UserRole.STUDENT) {
      if (application.student.userId !== userId) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this application',
        });
      }
    } else if (userRole === UserRole.EMPLOYER) {
      const isOwnerEmployer = application.job.company.employers.some(
        (e) => e.userId === userId,
      );
      if (!isOwnerEmployer) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this application',
        });
      }
    }

    if (application.cv?.deletedAt) {
      return { ...application, cv: null };
    }
    if (application.cv) {
      const { deletedAt: _deletedAt, ...safeCv } = application.cv;
      return { ...application, cv: safeCv };
    }

    return application;
  }

  async downloadApplicationCv(
    userId: string,
    applicationId: string,
    userRole: UserRole,
  ) {
    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        student: { select: { userId: true } },
        job: {
          select: {
            company: { select: { employers: { select: { userId: true } } } },
          },
        },
        cv: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
            storageKey: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (userRole === UserRole.STUDENT) {
      if (application.student.userId !== userId) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this application CV',
        });
      }
    } else if (userRole === UserRole.EMPLOYER) {
      const isOwnerEmployer = application.job.company.employers.some(
        (e) => e.userId === userId,
      );
      if (!isOwnerEmployer) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this application CV',
        });
      }
    }

    if (!application.cv || application.cv.deletedAt) {
      throw new NotFoundException({
        code: 'CV_ATTACHMENT_NOT_FOUND',
        message: 'No CV is attached to this application.',
      });
    }

    if (!this.cvStorage) {
      storageUnavailable();
    }

    let bytes: Buffer;
    try {
      bytes = await this.cvStorage.read(
        application.cv.storageKey,
        application.cv.sizeBytes,
      );
    } catch {
      storageUnavailable();
    }

    await this.db.client.auditLog.create({
      data: {
        actorId: userId,
        action: 'APPLICATION_CV_DOWNLOADED',
        entity: 'Application',
        entityId: application.id,
        metadata: { cvId: application.cv.id, role: userRole },
      },
    });

    return {
      bytes,
      name: application.cv.originalName,
      mimeType: application.cv.mimeType,
    };
  }

  async getEmployerApplications(
    employerUserId: string,
    query: QueryJobApplicationsDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.ApplicationWhereInput = {};

    if (userRole === UserRole.EMPLOYER) {
      const employer = await this.getEmployerProfile(employerUserId);
      where.job = {
        companyId: employer.companyId!,
      };

      if (query.jobId) {
        const job = await this.db.client.job.findUnique({
          where: { id: query.jobId },
          select: { companyId: true },
        });

        if (!job) {
          throw new NotFoundException({
            code: 'JOB_NOT_FOUND',
            message: 'Job not found',
          });
        }

        if (job.companyId !== employer.companyId) {
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message:
              'You do not have permission to view applicants for this job',
          });
        }

        where.jobId = query.jobId;
      }
    } else if (query.jobId) {
      where.jobId = query.jobId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      const search = query.search;
      where.student = {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ],
      };
    }

    const [total, data] = await Promise.all([
      this.db.client.application.count({ where }),
      this.db.client.application.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { submittedAt: 'desc' },
        include: {
          student: {
            include: {
              user: {
                select: { id: true, email: true },
              },
              skills: { include: { skill: true } },
            },
          },
          job: {
            include: {
              company: true,
              category: true,
            },
          },
          match: { select: applicationMatchSelect },
          cv: { select: { ...cvAttachmentSelect, deletedAt: true } },
          history: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          interviews: {
            orderBy: { scheduledAt: 'desc' },
          },
        },
      }),
    ]);

    const sanitizedData = data.map((item) => {
      const appWithCv = item as typeof item & {
        cv?: ({ deletedAt?: Date | null } & Record<string, unknown>) | null;
      };
      if (!appWithCv.cv) {
        return item;
      }
      if (appWithCv.cv.deletedAt) {
        return { ...item, cv: null };
      }
      const { deletedAt: _deletedAt, ...safeCv } = appWithCv.cv;
      return { ...item, cv: safeCv };
    });

    return {
      data: sanitizedData,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getJobApplications(
    employerUserId: string,
    jobId: string,
    query: QueryJobApplicationsDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    const combinedQuery = new QueryJobApplicationsDto();
    combinedQuery.page = query.page;
    combinedQuery.pageSize = query.pageSize;
    combinedQuery.status = query.status;
    combinedQuery.search = query.search;
    combinedQuery.jobId = jobId;

    return this.getEmployerApplications(
      employerUserId,
      combinedQuery,
      userRole,
    );
  }

  async reviewApplication(
    employerUserId: string,
    applicationId: string,
    dto?: ReviewCandidateDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    let employerCompanyId: string | undefined;
    if (userRole === UserRole.EMPLOYER) {
      const employer = await this.getEmployerProfile(employerUserId);
      employerCompanyId = employer.companyId!;
    }

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            company: {
              include: {
                employers: { select: { userId: true } },
              },
            },
          },
        },
        student: {
          include: {
            user: { select: { id: true, email: true } },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (
      userRole === UserRole.EMPLOYER &&
      application.job.companyId !== employerCompanyId
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to review this application',
      });
    }

    if (application.status === ApplicationStatus.REVIEWING) {
      return application;
    }

    const isValidTransition = canTransitionApplication(
      application.status,
      ApplicationStatus.REVIEWING,
      userRole,
    );

    if (!isValidTransition) {
      throw new BadRequestException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot transition application from ${application.status} to REVIEWING`,
      });
    }

    return this.db.client.$transaction(async (tx) => {
      const updateResult = await tx.application.updateMany({
        where: {
          id: applicationId,
          status: ApplicationStatus.SUBMITTED,
        },
        data: {
          status: ApplicationStatus.REVIEWING,
          updatedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Application status has changed or cannot be reviewed',
        });
      }

      const reason =
        dto?.note ?? 'Employer started reviewing candidate profile.';
      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.REVIEWING,
          reason,
          changedById: employerUserId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: employerUserId,
          action: 'APPLICATION_REVIEWED',
          entity: 'Application',
          entityId: applicationId,
          metadata: {
            previousStatus: application.status,
            newStatus: ApplicationStatus.REVIEWING,
            note: dto?.note ?? null,
          },
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    });
  }

  async shortlistApplication(
    employerUserId: string,
    applicationId: string,
    dto?: ShortlistCandidateDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    let employerCompanyId: string | undefined;
    if (userRole === UserRole.EMPLOYER) {
      const employer = await this.getEmployerProfile(employerUserId);
      employerCompanyId = employer.companyId!;
    }

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            company: {
              include: {
                employers: { select: { userId: true } },
              },
            },
          },
        },
        student: {
          include: {
            user: { select: { id: true, email: true } },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (
      userRole === UserRole.EMPLOYER &&
      application.job.companyId !== employerCompanyId
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to shortlist this candidate',
      });
    }

    const isValidTransition = canTransitionApplication(
      application.status,
      ApplicationStatus.SHORTLISTED,
      userRole,
    );

    if (!isValidTransition) {
      throw new BadRequestException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot shortlist candidate from ${application.status} status`,
      });
    }

    return this.db.client.$transaction(async (tx) => {
      const updateResult = await tx.application.updateMany({
        where: {
          id: applicationId,
          status: {
            in: [ApplicationStatus.SUBMITTED, ApplicationStatus.REVIEWING],
          },
        },
        data: {
          status: ApplicationStatus.SHORTLISTED,
          updatedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Application status has changed or cannot be shortlisted',
        });
      }

      const reason =
        dto?.note ??
        dto?.reason ??
        'Candidate profile shortlisted for interview consideration.';

      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.SHORTLISTED,
          reason,
          changedById: employerUserId,
        },
      });

      await tx.notification.create({
        data: {
          userId: application.student.userId,
          type: NotificationType.APPLICATION_SHORTLISTED,
          title: 'Application Shortlisted',
          body: `${application.job.company.name} has shortlisted your application for ${application.job.title}.`,
          data: {
            jobId: application.job.id,
            applicationId: application.id,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: employerUserId,
          action: 'APPLICATION_SHORTLISTED',
          entity: 'Application',
          entityId: applicationId,
          metadata: {
            previousStatus: application.status,
            newStatus: ApplicationStatus.SHORTLISTED,
            reason,
          },
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    });
  }

  async acceptApplication(
    employerUserId: string,
    applicationId: string,
    dto?: AcceptApplicationDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    let employerCompanyId: string | undefined;
    if (userRole === UserRole.EMPLOYER) {
      const employer = await this.getEmployerProfile(employerUserId);
      employerCompanyId = employer.companyId!;
    }

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            company: {
              include: {
                employers: { select: { userId: true } },
              },
            },
          },
        },
        student: {
          include: {
            user: { select: { id: true, email: true } },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (
      userRole === UserRole.EMPLOYER &&
      application.job.companyId !== employerCompanyId
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message:
          'You do not have permission to make hiring decisions for this application',
      });
    }

    if (
      application.status === ApplicationStatus.ACCEPTED ||
      application.status === ApplicationStatus.REJECTED ||
      application.status === ApplicationStatus.DECLINED ||
      application.status === ApplicationStatus.WITHDRAWN
    ) {
      throw new BadRequestException({
        code: 'APPLICATION_TERMINAL_STATE',
        message:
          'Application is already in a terminal state (ACCEPTED, REJECTED, or WITHDRAWN)',
      });
    }

    const isValidTransition = canTransitionApplication(
      application.status,
      ApplicationStatus.ACCEPTED,
      userRole,
    );

    if (!isValidTransition) {
      throw new BadRequestException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot accept application from ${application.status} status. Candidate must be in INTERVIEW stage.`,
      });
    }

    return this.db.client.$transaction(async (tx) => {
      const updateResult = await tx.application.updateMany({
        where: {
          id: applicationId,
          status: ApplicationStatus.INTERVIEW,
        },
        data: {
          status: ApplicationStatus.ACCEPTED,
          updatedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Application status has changed or cannot be accepted',
        });
      }

      // Mark any remaining pending/accepted interviews as completed
      await tx.interview.updateMany({
        where: {
          applicationId,
          status: {
            in: [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED],
          },
        },
        data: {
          status: InterviewStatus.COMPLETED,
          updatedAt: new Date(),
        },
      });

      const reason =
        dto?.note ?? 'Candidate officially accepted for the position.';

      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.ACCEPTED,
          reason,
          changedById: employerUserId,
        },
      });

      await tx.notification.create({
        data: {
          userId: application.student.userId,
          type: NotificationType.APPLICATION_ACCEPTED,
          title: 'Congratulations! Application Accepted',
          body: `${application.job.company.name} has accepted your application for ${application.job.title}.`,
          data: {
            jobId: application.job.id,
            applicationId: application.id,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: employerUserId,
          action: 'APPLICATION_ACCEPTED',
          entity: 'Application',
          entityId: applicationId,
          metadata: {
            previousStatus: application.status,
            newStatus: ApplicationStatus.ACCEPTED,
            note: dto?.note ?? null,
          },
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
          interviews: {
            orderBy: { scheduledAt: 'desc' },
          },
        },
      });
    });
  }

  async rejectApplication(
    employerUserId: string,
    applicationId: string,
    dto?: RejectApplicationDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    let employerCompanyId: string | undefined;
    if (userRole === UserRole.EMPLOYER) {
      const employer = await this.getEmployerProfile(employerUserId);
      employerCompanyId = employer.companyId!;
    }

    const application = await this.db.client.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            company: {
              include: {
                employers: { select: { userId: true } },
              },
            },
          },
        },
        student: {
          include: {
            user: { select: { id: true, email: true } },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found',
      });
    }

    if (
      userRole === UserRole.EMPLOYER &&
      application.job.companyId !== employerCompanyId
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message:
          'You do not have permission to make hiring decisions for this application',
      });
    }

    if (
      application.status === ApplicationStatus.ACCEPTED ||
      application.status === ApplicationStatus.REJECTED ||
      application.status === ApplicationStatus.DECLINED ||
      application.status === ApplicationStatus.WITHDRAWN
    ) {
      throw new BadRequestException({
        code: 'APPLICATION_TERMINAL_STATE',
        message:
          'Application is already in a terminal state (ACCEPTED, REJECTED, or WITHDRAWN)',
      });
    }

    const isValidTransition = canTransitionApplication(
      application.status,
      ApplicationStatus.REJECTED,
      userRole,
    );

    if (!isValidTransition) {
      throw new BadRequestException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot reject application from ${application.status} status`,
      });
    }

    return this.db.client.$transaction(async (tx) => {
      const updateResult = await tx.application.updateMany({
        where: {
          id: applicationId,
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
          updatedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Application status has changed or cannot be rejected',
        });
      }

      // If any scheduled/proposed interviews exist, cancel them
      await tx.interview.updateMany({
        where: {
          applicationId,
          status: {
            in: [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED],
          },
        },
        data: {
          status: InterviewStatus.CANCELLED,
          notes: 'Cancelled due to candidate application rejection.',
          updatedAt: new Date(),
        },
      });

      const reason =
        dto?.reason ??
        dto?.feedback ??
        'Candidate application was not selected for this position.';

      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: ApplicationStatus.REJECTED,
          reason,
          changedById: employerUserId,
        },
      });

      await tx.notification.create({
        data: {
          userId: application.student.userId,
          type: NotificationType.APPLICATION_REJECTED,
          title: 'Application Update',
          body: `Your application for ${application.job.title} at ${application.job.company.name} was not selected.`,
          data: {
            jobId: application.job.id,
            applicationId: application.id,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: employerUserId,
          action: 'APPLICATION_REJECTED',
          entity: 'Application',
          entityId: applicationId,
          metadata: {
            previousStatus: application.status,
            newStatus: ApplicationStatus.REJECTED,
            reason,
          },
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          job: {
            include: {
              company: true,
              category: true,
              skills: { include: { skill: true } },
            },
          },
          student: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
          interviews: {
            orderBy: { scheduledAt: 'desc' },
          },
        },
      });
    });
  }

  async updateHiringOutcome(
    employerUserId: string,
    applicationId: string,
    dto: HiringOutcomeDto,
    userRole: UserRole = UserRole.EMPLOYER,
  ) {
    if (dto.outcome === 'ACCEPTED') {
      return this.acceptApplication(
        employerUserId,
        applicationId,
        { note: dto.note ?? dto.reason },
        userRole,
      );
    }

    return this.rejectApplication(
      employerUserId,
      applicationId,
      { reason: dto.reason ?? dto.note },
      userRole,
    );
  }
}
