import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { constants } from 'node:fs';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CV_MAX_BYTES } from './cv-file.js';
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
  async read(key: string, size: number) {
    const handle = await open(
      this.path(key),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const info = await handle.stat();
      if (!info.isFile() || info.size !== size || info.size > CV_MAX_BYTES)
        throw new Error('Stored CV size mismatch');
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
export function storageUnavailable(): never {
  throw new ServiceUnavailableException({ code: 'CV_STORAGE_UNAVAILABLE' });
}
