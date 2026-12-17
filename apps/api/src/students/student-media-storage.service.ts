import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { constants } from 'node:fs';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export type StudentMediaKind = 'avatar' | 'cover';

export const STUDENT_AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MiB
export const STUDENT_COVER_MAX_BYTES = 4 * 1024 * 1024; // 4 MiB

export type StudentImageUpload = {
  originalname?: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function detectAllowedImageMime(bytes: Buffer): string | null {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateStudentImageUpload(
  file: StudentImageUpload | undefined,
  kind: StudentMediaKind,
): { bytes: Buffer; mimeType: string; sizeBytes: number } {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new BadRequestException({
      code: 'STUDENT_IMAGE_REQUIRED',
      message: 'Please choose an image file (PNG, JPG, or WebP) to upload.',
    });
  }

  const maxBytes =
    kind === 'avatar' ? STUDENT_AVATAR_MAX_BYTES : STUDENT_COVER_MAX_BYTES;
  if (file.buffer.length > maxBytes) {
    throw new BadRequestException({
      code: 'STUDENT_IMAGE_TOO_LARGE',
      message:
        kind === 'avatar'
          ? 'Student avatar must be 2 MB or smaller.'
          : 'Student cover image must be 4 MB or smaller.',
    });
  }

  const detectedMime = detectAllowedImageMime(file.buffer);
  if (!detectedMime) {
    throw new BadRequestException({
      code: 'UNSUPPORTED_STUDENT_IMAGE_TYPE',
      message: 'Only PNG, JPEG, and WebP images are supported.',
    });
  }

  return {
    bytes: file.buffer,
    mimeType: detectedMime,
    sizeBytes: file.buffer.length,
  };
}

@Injectable()
export class StudentMediaService {
  private readonly root: string;

  constructor(config: ConfigService) {
    const cvRoot = resolve(
      config.get<string>('CV_STORAGE_PATH') || '.data/cvs',
    );
    this.root = join(cvRoot, 'student-media');
  }

  private path(key: string) {
    if (!UUID_RE.test(key)) {
      throw new Error('Invalid student media storage key');
    }
    return join(this.root, key);
  }

  async write(key: string, bytes: Buffer) {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const handle = await open(
      this.path(key),
      constants.O_CREAT |
        constants.O_EXCL |
        constants.O_WRONLY |
        constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } catch (error) {
      await this.remove(key).catch(() => {});
      throw error;
    } finally {
      await handle.close();
    }
  }

  async read(key: string, expectedSize: number): Promise<Buffer> {
    const handle = await open(
      this.path(key),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const info = await handle.stat();
      if (
        !info.isFile() ||
        info.size !== expectedSize ||
        info.size > STUDENT_COVER_MAX_BYTES
      ) {
        throw new Error('Stored student media size mismatch');
      }
      return await handle.readFile();
    } finally {
      await handle.close();
    }
  }

  async remove(key: string) {
    try {
      await unlink(this.path(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

export function studentMediaUnavailable(): never {
  throw new ServiceUnavailableException({
    code: 'STUDENT_MEDIA_UNAVAILABLE',
    message: 'Student media storage is temporarily unavailable.',
  });
}
