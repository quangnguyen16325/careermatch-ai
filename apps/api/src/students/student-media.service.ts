import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { StudentsService } from './students.service.js';
import {
  StudentMediaService as StudentMediaStorage,
  studentMediaUnavailable,
  validateStudentImageUpload,
  type StudentImageUpload,
} from './student-media-storage.service.js';
export type StudentMediaKind = 'avatar' | 'cover';
export function parseStudentMediaKind(value: string): StudentMediaKind {
  if (value === 'avatar' || value === 'cover') return value;
  throw new BadRequestException({
    code: 'INVALID_STUDENT_MEDIA_KIND',
    message: 'Choose avatar or cover.',
  });
}
@Injectable()
export class StudentProfileMediaService {
  constructor(
    private readonly db: DatabaseService,
    private readonly storage: StudentMediaStorage,
    private readonly students: StudentsService,
  ) {}
  async change(
    userId: string,
    kind: StudentMediaKind,
    file?: StudentImageUpload,
    remove = false,
  ) {
    const image = remove ? null : validateStudentImageUpload(file, kind);
    const profile = await this.db.client.studentProfile.findUnique({
      where: { userId },
    });
    if (!profile) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    const keyField = kind === 'avatar' ? 'avatarStorageKey' : 'coverStorageKey';
    const oldKey = profile[keyField];
    const nextKey = image ? randomUUID() : null;
    if (image && nextKey) {
      try {
        await this.storage.write(nextKey, image.bytes);
      } catch {
        studentMediaUnavailable();
      }
    }
    try {
      await this.db.client.$transaction(async (tx) => {
        const result = await tx.studentProfile.updateMany({
          where: { userId, version: profile.version },
          data: {
            [keyField]: nextKey,
            [kind + 'MimeType']: image?.mimeType ?? null,
            [kind + 'SizeBytes']: image?.sizeBytes ?? null,
            version: { increment: 1 },
          },
        });
        if (!result.count)
          throw new ConflictException({ code: 'PROFILE_VERSION_CONFLICT' });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            entity: 'StudentProfile',
            entityId: profile.id,
            action: remove ? 'STUDENT_IMAGE_REMOVED' : 'STUDENT_IMAGE_UPDATED',
            metadata: { kind },
          },
        });
      });
    } catch (error) {
      if (nextKey) await this.storage.remove(nextKey).catch(() => {});
      throw error;
    }
    if (oldKey) await this.storage.remove(oldKey).catch(() => {});
    return this.students.getProfile(userId);
  }
  async read(userId: string, kind: StudentMediaKind) {
    const profile = await this.db.client.studentProfile.findUnique({
      where: { userId },
    });
    const key =
      kind === 'avatar' ? profile?.avatarStorageKey : profile?.coverStorageKey;
    const size =
      kind === 'avatar' ? profile?.avatarSizeBytes : profile?.coverSizeBytes;
    const mimeType =
      kind === 'avatar' ? profile?.avatarMimeType : profile?.coverMimeType;
    if (!key || !size || !mimeType)
      throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    try {
      return { bytes: await this.storage.read(key, size), mimeType };
    } catch {
      studentMediaUnavailable();
    }
  }
}
