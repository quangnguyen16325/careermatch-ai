import { mkdtemp, rm, readFile, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { CvStorageService } from './cv-storage.service.js';
describe('private CV filesystem storage', () => {
  let root: string, storage: CvStorageService;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'cm-cv-'));
    storage = new CvStorageService(
      new ConfigService({ CV_STORAGE_PATH: root }),
    );
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });
  it('uses private files, reads exact bytes and does not overwrite keys', async () => {
    const key = randomUUID(),
      bytes = Buffer.from('synthetic');
    await storage.write(key, bytes);
    expect((await stat(join(root, key))).mode & 0o777).toBe(0o600);
    expect(await storage.read(key, bytes.length)).toEqual(bytes);
    await expect(storage.write(key, Buffer.from('other'))).rejects.toThrow();
    expect(await readFile(join(root, key))).toEqual(bytes);
    await expect(storage.read(key, bytes.length + 1)).rejects.toThrow();
    await storage.remove(key);
    await storage.remove(key);
  });
  it('rejects traversal keys and never follows a file symlink', async () => {
    await expect(
      storage.write('../escape', Buffer.from('x')),
    ).rejects.toThrow();
    const key = randomUUID();
    await symlink('/etc/hosts', join(root, key));
    await expect(storage.read(key, 1)).rejects.toThrow();
  });
});
