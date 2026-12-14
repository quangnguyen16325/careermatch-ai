import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import { AnalysisFailure, CvAnalysisClient } from './cv-analysis-client.js';
import { CvStorageError, CvStorageService } from './cv-storage.service.js';
export const analysisSelect = {
  id: true,
  cvId: true,
  status: true,
  provider: true,
  model: true,
  modelVersion: true,
  promptVersion: true,
  parserVersion: true,
  summary: true,
  errorCode: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  skills: {
    select: {
      skillId: true,
      confidence: true,
      evidence: true,
      skill: { select: { name: true } },
    },
  },
} satisfies Prisma.CvAnalysisSelect;
function present<
  T extends {
    summary: unknown;
    skills: {
      skillId: string;
      confidence: number;
      evidence: string | null;
      skill: { name: string };
    }[];
  },
>(analysis: T) {
  const { summary, skills, ...metadata } = analysis;
  return {
    ...metadata,
    result: summary,
    catalogSkills: skills.map(({ skill, ...entry }) => ({
      ...entry,
      name: skill.name,
    })),
  };
}
@Injectable()
export class CvAnalysisService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
    private readonly ai: CvAnalysisClient,
    private readonly storage: CvStorageService,
  ) {}
  getAiStatus() {
    const provider = this.config.get<string>('CV_ANALYSIS_PROVIDER', 'mock');
    const model =
      provider === 'mock'
        ? 'mock-keyword'
        : (this.config.get<string>('CV_ANALYSIS_MODEL') ?? '');
    return {
      provider,
      model,
      requiresExternalConsent: provider !== 'mock',
    };
  }
  async start(userId: string, cvId: string, consent: boolean) {
    const provider = this.config.get<string>('CV_ANALYSIS_PROVIDER', 'mock');
    const model =
      provider === 'mock'
        ? 'mock-keyword'
        : this.config.get<string>('CV_ANALYSIS_MODEL');
    if (
      !['mock', 'gemini', 'groq'].includes(provider) ||
      !model ||
      model.length > 120 ||
      !(provider === 'groq'
        ? /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)?$/
        : /^[A-Za-z0-9._-]+$/).test(model)
    )
      throw new ServiceUnavailableException({ code: 'AI_CONFIGURATION_ERROR' });
    try {
      return await this.db.client.$transaction(async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM "Cv" WHERE id = ${cvId}::uuid FOR UPDATE`,
        );
        const cv = await tx.cv.findFirst({
          where: { id: cvId, deletedAt: null, student: { userId } },
          select: { id: true, storageKey: true, sizeBytes: true },
        });
        if (!cv) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
        try {
          await this.storage.verify(cv.storageKey, cv.sizeBytes);
        } catch (error) {
          const code =
            error instanceof CvStorageError
              ? error.code
              : 'CV_STORAGE_UNAVAILABLE';
          if (code === 'CV_FILE_NOT_FOUND')
            throw new NotFoundException({ code });
          throw new ServiceUnavailableException({ code });
        }
        if (provider !== 'mock' && !consent)
          throw new BadRequestException({
            code: 'AI_CONSENT_REQUIRED',
            message: 'Explicit external processing consent is required.',
          });
        const active = await tx.cvAnalysis.count({
          where: { cvId, status: { in: ['QUEUED', 'PROCESSING'] } },
        });
        if (active)
          throw new ConflictException({ code: 'CV_ANALYSIS_IN_PROGRESS' });
        const now = new Date();
        const analysis = await tx.cvAnalysis.create({
          data: {
            cvId,
            provider,
            model,
            requestedAt: now,
            externalConsentAt: provider !== 'mock' ? now : null,
          },
          select: analysisSelect,
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'CV_ANALYSIS_REQUESTED',
            entity: 'CvAnalysis',
            entityId: analysis.id,
            metadata: { provider, externalConsent: provider !== 'mock' },
          },
        });
        return present(analysis);
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException({ code: 'CV_ANALYSIS_IN_PROGRESS' });
      throw error;
    }
  }
  async get(userId: string, cvId: string, id: string) {
    const analysis = await this.db.client.cvAnalysis.findFirst({
      where: { id, cvId, cv: { deletedAt: null, student: { userId } } },
      select: analysisSelect,
    });
    if (!analysis) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    return present(analysis);
  }
  async review(userId: string, cvId: string, id: string, consent: boolean, locale: 'vi' | 'en' = 'en') {
    const provider = this.config.get<string>('CV_ANALYSIS_PROVIDER', 'mock');
    if (provider !== 'mock' && !consent) {
      throw new BadRequestException({
        code: 'AI_CONSENT_REQUIRED',
        message: 'Explicit external processing consent is required.',
      });
    }
    const analysis = await this.db.client.cvAnalysis.findFirst({
      where: { id, cvId, cv: { deletedAt: null, student: { userId } } },
      select: { id: true, status: true, summary: true },
    });
    if (!analysis) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    if (analysis.status !== 'COMPLETED' || !analysis.summary || typeof analysis.summary !== 'object') {
      throw new BadRequestException({
        code: 'CV_ANALYSIS_NOT_READY',
        message: 'CV analysis must be completed before requesting AI feedback.',
      });
    }
    const summary = analysis.summary as {
      skills?: { name: string }[];
      education?: string[];
      experience?: string[];
      projects?: string[];
      certificates?: string[];
      careerGoal?: string | null;
    };
    try {
      return await this.ai.reviewCv({
        skills: Array.isArray(summary.skills) ? summary.skills.map((s) => s.name) : [],
        education: Array.isArray(summary.education) ? summary.education : [],
        experience: Array.isArray(summary.experience) ? summary.experience : [],
        projects: Array.isArray(summary.projects) ? summary.projects : [],
        certificates: Array.isArray(summary.certificates) ? summary.certificates : [],
        careerGoal: typeof summary.careerGoal === 'string' ? summary.careerGoal : null,
        consentToExternalProcessing: consent,
        locale,
        correlationId: analysis.id,
      });
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        throw new ServiceUnavailableException({
          code: error.code,
          message: 'AI CV feedback is temporarily unavailable.',
        });
      }
      throw error;
    }
  }
}
