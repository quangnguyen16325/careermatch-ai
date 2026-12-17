import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { constants } from 'node:fs';
import { mkdir, open, unlink, type FileHandle } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CV_MAX_BYTES } from './cv-file.js';

export type CvStorageErrorCode =
  | 'CV_FILE_NOT_FOUND'
  | 'CV_STORAGE_ACCESS_FAILED'
  | 'CV_STORAGE_UNAVAILABLE'
  | 'CV_FILE_INTEGRITY_ERROR';

export class CvStorageError extends Error {
  constructor(readonly code: CvStorageErrorCode) {
    super(code);
    this.name = 'CvStorageError';
  }
}

function toCvStorageError(error: unknown): CvStorageError {
  if (error instanceof CvStorageError) return error;
  const code =
    error && typeof error === 'object' && 'code' in error
      ? error.code
      : undefined;
  if (code === 'ENOENT')
    return new CvStorageError('CV_FILE_NOT_FOUND');
  if (code === 'EACCES' || code === 'EPERM')
    return new CvStorageError('CV_STORAGE_ACCESS_FAILED');
  if (
    error instanceof Error &&
    (error.message === 'Invalid internal storage key' ||
      error.message === 'Stored CV size mismatch')
  )
    return new CvStorageError('CV_FILE_INTEGRITY_ERROR');
  return new CvStorageError('CV_STORAGE_UNAVAILABLE');
}

@Injectable()
export class CvStorageService {
  private readonly root: string;
  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('CV_STORAGE_PATH') || '.data/cvs');
  }
  private path(key: string) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
        key,
      )
    )
      throw new Error('Invalid internal storage key');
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
  private async openReadableFile(key: string, size: number) {
    let handle: FileHandle | undefined;
    try {
      handle = await open(
        this.path(key),
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      const info = await handle.stat();
      if (!info.isFile() || info.size !== size || info.size > CV_MAX_BYTES)
        throw new Error('Stored CV size mismatch');
      return handle;
    } catch (error) {
      if (handle) {
        try {
          await handle.close();
        } catch (closeError) {
          throw toCvStorageError(closeError);
        }
      }
      throw toCvStorageError(error);
    }
  }
  async verify(key: string, size: number) {
    const handle = await this.openReadableFile(key, size);
    try {
      await handle.close();
    } catch (error) {
      throw toCvStorageError(error);
    }
  }
  async read(key: string, size: number) {
    const handle = await this.openReadableFile(key, size);
    let bytes: Buffer;
    try {
      bytes = await handle.readFile();
    } catch (error) {
      try {
        await handle.close();
      } catch (closeError) {
        throw toCvStorageError(closeError);
      }
      throw toCvStorageError(error);
    }
    try {
      await handle.close();
    } catch (error) {
      throw toCvStorageError(error);
    }
    return bytes;
  }
  async remove(key: string) {
    try {
      await unlink(this.path(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}
export function storageUnavailable(): never {
  throw new ServiceUnavailableException({ code: 'CV_STORAGE_UNAVAILABLE' });
}
