import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Prisma, type CvAnalysis } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import {
  CvStorageError,
  CvStorageService,
} from './cv-storage.service.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
  type AnalysisResult,
} from './cv-analysis-client.js';
@Injectable()
export class CvAnalysisWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CvAnalysisWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  private stopping = false;
  private consecutiveDispatchFailures = 0;
  private retryAfter = 0;
  constructor(
    private readonly db: DatabaseService,
    private readonly storage: CvStorageService,
    private readonly ai: CvAnalysisClient,
    private readonly config: ConfigService,
  ) {}
  onModuleInit() {
    if (this.config.get('CV_ANALYSIS_WORKER_ENABLED', 'true') !== 'true')
      return;
    this.timer = setInterval(() => void this.tick(), 1000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }
  async tick() {
    if (this.running || this.stopping || Date.now() < this.retryAfter) return;
    this.running = this.work()
      .then(() => {
        this.consecutiveDispatchFailures = 0;
        this.retryAfter = 0;
      })
      .catch((error: unknown) => {
        this.consecutiveDispatchFailures += 1;
        const delay = Math.min(
          60_000,
          2_000 * 2 ** Math.min(this.consecutiveDispatchFailures - 1, 5),
        );
        this.retryAfter = Date.now() + delay;
        this.logger.error(
          'CV analysis dispatch deferred; persisted queue retained.',
          error instanceof Error ? error.stack : String(error),
        );
      });
    try {
      await this.running;
    } finally {
      this.running = undefined;
    }
  }
  private async work() {
    const expired = await this.db.client.cvAnalysis.findMany({
      where: {
        status: 'PROCESSING',
        requestedAt: { not: null },
        leaseExpiresAt: { lt: new Date() },
      },
      take: 25,
      select: {
        id: true,
        cvId: true,
        cv: { select: { student: { select: { userId: true } } } },
      },
    });
    for (const item of expired)
      await this.db.client.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT id FROM "Cv" WHERE id = ${item.cvId}::uuid FOR UPDATE SKIP LOCKED`,
        );
        if (!locked.length) return;
        const changed = await tx.cvAnalysis.updateMany({
          where: {
            id: item.id,
            status: 'PROCESSING',
            leaseExpiresAt: { lt: new Date() },
          },
          data: {
            status: 'FAILED',
            errorCode: 'AI_WORKER_INTERRUPTED',
            completedAt: new Date(),
            leaseExpiresAt: null,
            processingToken: null,
          },
        });
        if (changed.count)
          await tx.auditLog.create({
            data: {
              actorId: item.cv.student.userId,
              action: 'CV_ANALYSIS_FAILED',
              entity: 'CvAnalysis',
              entityId: item.id,
              metadata: { errorCode: 'AI_WORKER_INTERRUPTED' },
            },
          });
      });
    const job = await this.db.client.$transaction(async (tx) => {
      const next = await tx.cvAnalysis.findFirst({
        where: { status: 'QUEUED', requestedAt: { not: null } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, cvId: true },
      });
      if (!next) return null;
      const locked = await tx.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT id FROM "Cv" WHERE id = ${next.cvId}::uuid FOR UPDATE SKIP LOCKED`,
      );
      if (!locked.length) return null;
      const token = randomUUID();
      const now = new Date();
      const claimed = await tx.cvAnalysis.updateMany({
        where: { id: next.id, status: 'QUEUED' },
        data: {
          status: 'PROCESSING',
          processingToken: token,
          startedAt: now,
          leaseExpiresAt: new Date(now.getTime() + 120000),
        },
      });
      if (!claimed.count) return null;
      return tx.cvAnalysis.findUniqueOrThrow({
        where: { id: next.id },
        include: {
          cv: {
            include: {
              student: {
                select: {
                  userId: true,
                  user: { select: { status: true, role: true } },
                },
              },
            },
          },
        },
      });
    });
    if (!job) return;
    let parserVersion: string | undefined;
    try {
      if (job.cv.deletedAt || job.cv.student.user.status !== 'ACTIVE')
        throw new AnalysisFailure('ACCOUNT_SUSPENDED');
      if (job.cv.student.user.role !== 'STUDENT')
        throw new AnalysisFailure('FORBIDDEN');
      let bytes: Buffer;
      try {
        bytes = await this.storage.read(job.cv.storageKey, job.cv.sizeBytes);
      } catch (error) {
        this.logger.error(
          `CV analysis ${job.id} could not read its submitted document.`,
          error instanceof Error ? error.stack : String(error),
        );
        throw new AnalysisFailure(
          error instanceof CvStorageError
            ? error.code
            : 'CV_STORAGE_UNAVAILABLE',
        );
      }
      const extracted = await this.ai.extract(bytes, job.cv.mimeType);
      parserVersion = extracted.parserVersion;
      const eligible = await this.db.client.cvAnalysis.findFirst({
        where: {
          id: job.id,
          status: 'PROCESSING',
          processingToken: job.processingToken,
          leaseExpiresAt: { gt: new Date() },
          cv: {
            deletedAt: null,
            student: { user: { status: 'ACTIVE', role: 'STUDENT' } },
          },
        },
        select: { id: true },
      });
      if (!eligible) throw new AnalysisFailure('AI_WORKER_INTERRUPTED');
      if (job.provider !== 'mock' && !job.externalConsentAt)
        throw new AnalysisFailure('AI_CONSENT_REQUIRED');
      const result = await this.ai.analyze(
        extracted.text,
        job.id,
        job.provider,
        job.model,
        Boolean(job.externalConsentAt),
      );
      await this.finish(job, result, undefined, parserVersion);
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        this.logger.warn(`CV analysis ${job.id} failed: ${error.code}`);
      } else {
        this.logger.error(
          `CV analysis ${job.id} failed unexpectedly.`,
          error instanceof Error ? error.stack : String(error),
        );
      }
      await this.finish(
        job,
        undefined,
        error instanceof AnalysisFailure ? error.code : 'AI_UNAVAILABLE',
        parserVersion,
      );
    }
  }
  private async finish(
    job: CvAnalysis & { cv: { student: { userId: string } } },
    result?: AnalysisResult,
    errorCode?: string,
    parserVersion?: string,
  ) {
    await this.db.client.$transaction(async (tx) => {
      const cv = await tx.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT id FROM "Cv" WHERE id = ${job.cvId}::uuid FOR UPDATE`,
      );
      if (!cv.length) return;
      const updated = await tx.cvAnalysis.updateMany({
        where: {
          id: job.id,
          status: 'PROCESSING',
          processingToken: job.processingToken,
          leaseExpiresAt: { gt: new Date() },
        },
        data: {
          status: result ? 'COMPLETED' : 'FAILED',
          summary: result
            ? ({
                skills: result.skills,
                education: result.education,
                experience: result.experience,
                projects: result.projects,
                certificates: result.certificates,
                careerGoal: result.careerGoal,
              } as Prisma.InputJsonValue)
            : Prisma.DbNull,
          modelVersion: result?.modelVersion ?? null,
          promptVersion: result?.promptVersion ?? null,
          parserVersion: parserVersion ?? null,
          errorCode: errorCode ?? null,
          completedAt: new Date(),
          leaseExpiresAt: null,
          processingToken: null,
        },
      });
      if (!updated.count) return;
      if (result) {
        const catalog = result.skills.length
          ? await tx.skill.findMany({
              where: {
                normalizedName: {
                  in: result.skills.map((skill) => skill.name),
                },
              },
              select: { id: true, normalizedName: true },
            })
          : [];
        const matches = result.skills.flatMap((skill) => {
          const item = catalog.find(
            (item) => item.normalizedName === skill.name,
          );
          return item
            ? [
                {
                  analysisId: job.id,
                  skillId: item.id,
                  confidence: skill.confidence,
                  evidence: skill.evidence,
                },
              ]
            : [];
        });
        if (matches.length)
          await tx.cvExtractedSkill.createMany({ data: matches });
        await tx.notification.create({
          data: {
            userId: job.cv.student.userId,
            eventKey: 'cv-analysis:' + job.id,
            type: 'CV_ANALYSIS_COMPLETED',
            title: 'CV analysis completed',
            body: 'Review the extracted suggestions before updating your profile.',
            data: { cvId: job.cvId, analysisId: job.id },
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: job.cv.student.userId,
          action: result ? 'CV_ANALYSIS_COMPLETED' : 'CV_ANALYSIS_FAILED',
          entity: 'CvAnalysis',
          entityId: job.id,
          metadata: { provider: job.provider, errorCode: errorCode ?? null },
        },
      });
    });
  }
}
