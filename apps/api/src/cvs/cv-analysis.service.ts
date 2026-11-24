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
  ) {}
  async start(userId: string, cvId: string, consent: boolean) {
    const provider = this.config.get<string>('CV_ANALYSIS_PROVIDER', 'mock');
    const model =
      provider === 'mock'
        ? 'mock-keyword'
        : this.config.get<string>('CV_ANALYSIS_MODEL');
    if (
      !['mock', 'gemini'].includes(provider) ||
      !model ||
      !/^[A-Za-z0-9._-]{1,120}$/.test(model)
    )
      throw new ServiceUnavailableException({ code: 'AI_CONFIGURATION_ERROR' });
    try {
      return await this.db.client.$transaction(async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM "Cv" WHERE id = ${cvId}::uuid FOR UPDATE`,
        );
        const cv = await tx.cv.findFirst({
          where: { id: cvId, deletedAt: null, student: { userId } },
          select: { id: true },
        });
        if (!cv) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
        if (provider === 'gemini' && !consent)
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
            externalConsentAt: provider === 'gemini' ? now : null,
          },
          select: analysisSelect,
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'CV_ANALYSIS_REQUESTED',
            entity: 'CvAnalysis',
            entityId: analysis.id,
            metadata: { provider, externalConsent: provider === 'gemini' },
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
}
