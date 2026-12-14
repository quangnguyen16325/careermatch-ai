import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import {
  CvStorageError,
  CvStorageService,
  storageUnavailable,
} from './cv-storage.service.js';
import { validateCv, type CvUpload } from './cv-file.js';
const metadata = {
  id: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
} satisfies Prisma.CvSelect;
function missing(): never {
  throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
}
@Injectable()
export class CvsService {
  private readonly logger = new Logger(CvsService.name);
  constructor(
    private readonly db: DatabaseService,
    private readonly storage: CvStorageService,
  ) {}
  async upload(userId: string, file: CvUpload | undefined) {
    const valid = await validateCv(file);
    const student = await this.db.client.studentProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!student) missing();
    const key = randomUUID();
    try {
      await this.storage.write(key, file!.buffer);
    } catch {
      storageUnavailable();
    }
    try {
      return await this.db.client.$transaction(async (tx) => {
        const cv = await tx.cv.create({
          data: {
            studentId: student.id,
            storageKey: key,
            originalName: valid.name,
            mimeType: valid.mimeType,
            sizeBytes: file!.size,
          },
          select: metadata,
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'CV_UPLOADED',
            entity: 'Cv',
            entityId: cv.id,
          },
        });
        return cv;
      });
    } catch (error) {
      try {
        await this.storage.remove(key);
      } catch {
        this.logger.error(
          'Failed to clean up uncommitted CV bytes; private storage reconciliation required.',
        );
      }
      throw error;
    }
  }
  async list(userId: string, page: number, pageSize: number) {
    const where = { student: { userId }, deletedAt: null };
    const [rows, total] = await this.db.client.$transaction([
      this.db.client.cv.findMany({
        where,
        select: {
          ...metadata,
          analyses: {
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: {
              id: true,
              status: true,
              provider: true,
              model: true,
              errorCode: true,
              completedAt: true,
              summary: true,
              _count: { select: { skills: true } },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.client.cv.count({ where }),
    ]);
    const items = rows.map(({ analyses, ...cv }) => {
      const latest = analyses[0];
      const extractedSkills =
        latest?.summary &&
        typeof latest.summary === 'object' &&
        !Array.isArray(latest.summary) &&
        Array.isArray((latest.summary as { skills?: unknown[] }).skills)
          ? (latest.summary as { skills: unknown[] }).skills.length
          : 0;
      return {
        ...cv,
        latestAnalysis: latest
          ? {
              id: latest.id,
              status: latest.status,
              provider: latest.provider,
              model: latest.model,
              skillCount: extractedSkills,
              catalogSkillCount: latest._count.skills,
              errorCode: latest.errorCode,
              completedAt: latest.completedAt,
            }
          : null,
      };
    });
    return { items, page, pageSize, total };
  }
  private async owned(userId: string, id: string) {
    const cv = await this.db.client.cv.findFirst({
      where: { id, student: { userId }, deletedAt: null },
      select: { ...metadata, storageKey: true },
    });
    if (!cv) missing();
    return cv;
  }
  async download(userId: string, id: string) {
    const cv = await this.owned(userId, id);
    let bytes: Buffer;
    try {
      bytes = await this.storage.read(cv.storageKey, cv.sizeBytes);
    } catch (error) {
      if (error instanceof CvStorageError) {
        if (error.code === 'CV_FILE_NOT_FOUND')
          throw new NotFoundException({ code: error.code });
        throw new ServiceUnavailableException({ code: error.code });
      }
      storageUnavailable();
    }
    await this.owned(userId, id); // A delete begun during the file read must not return its bytes.
    return { bytes, name: cv.originalName, mimeType: cv.mimeType };
  }
  async delete(userId: string, id: string) {
    const key = await this.db.client.$transaction(async (tx) => {
      // Future analysis creation must take this same row lock before queueing work.
      await tx.$queryRaw(
        Prisma.sql`SELECT id FROM "Cv" WHERE id = ${id}::uuid FOR UPDATE`,
      );
      const cv = await tx.cv.findFirst({
        where: { id, student: { userId } },
        select: { storageKey: true, deletedAt: true },
      });
      if (!cv) missing();
      if (!cv.deletedAt) {
        const active = await tx.cvAnalysis.count({
          where: { cvId: id, status: { in: ['QUEUED', 'PROCESSING'] } },
        });
        if (active)
          throw new ConflictException({ code: 'CV_ANALYSIS_IN_PROGRESS' });
        await tx.cv.update({ where: { id }, data: { deletedAt: new Date() } });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'CV_DELETED',
            entity: 'Cv',
            entityId: id,
          },
        });
      }
      return cv.storageKey;
    });
    try {
      await this.storage.remove(key);
    } catch {
      storageUnavailable();
    }
    // Logical deletion happens first; failed cleanup is private and retryable via DELETE.
    await this.db.client.cv.deleteMany({
      where: { id, student: { userId }, deletedAt: { not: null } },
    });
  }
}
