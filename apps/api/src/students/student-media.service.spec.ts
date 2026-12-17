import { describe, it, expect, vi } from 'vitest';
import { StudentProfileMediaService } from './student-media.service.js';
import { validateStudentImageUpload } from './student-media-storage.service.js';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
);
function fixture(count = 1) {
  const tx = {
    studentProfile: { updateMany: vi.fn().mockResolvedValue({ count }) },
    auditLog: { create: vi.fn() },
  };
  const client = {
    studentProfile: {
      findUnique: vi
        .fn()
        .mockResolvedValue({
          id: 'profile',
          version: 2,
          avatarStorageKey: 'old-image',
          avatarMimeType: 'image/png',
          avatarSizeBytes: png.length,
        }),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(tx)),
  };
  const storage = {
    write: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    read: vi.fn().mockResolvedValue(png),
  };
  const students = { getProfile: vi.fn().mockResolvedValue({ version: 3 }) };
  const service = new StudentProfileMediaService(
    { client } as never,
    storage as never,
    students as never,
  );
  return { service, client, tx, storage, students };
}
describe('Student profile images', () => {
  it('rejects SVG and oversized avatar even with a misleading MIME', () => {
    expect(() =>
      validateStudentImageUpload(
        {
          buffer: Buffer.from('<svg><script>alert(1)</script></svg>'),
          mimetype: 'image/png',
        },
        'avatar',
      ),
    ).toThrow();
    expect(() =>
      validateStudentImageUpload(
        { buffer: Buffer.alloc(2 * 1024 * 1024 + 1) },
        'avatar',
      ),
    ).toThrow();
    expect(
      validateStudentImageUpload(
        { buffer: png, mimetype: 'text/html' },
        'avatar',
      ).mimeType,
    ).toBe('image/png');
  });
  it('scopes media reads to the authenticated owner', async () => {
    const f = fixture();
    await f.service.read('owner', 'avatar');
    expect(f.client.studentProfile.findUnique).toHaveBeenCalledWith({
      where: { userId: 'owner' },
    });
    expect(f.storage.read).toHaveBeenCalledWith('old-image', png.length);
  });
  it('only removes the previous file after a successful guarded update', async () => {
    const f = fixture();
    await f.service.change('owner', 'avatar', { buffer: png });
    expect(f.tx.studentProfile.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'owner', version: 2 },
        data: expect.objectContaining({ version: { increment: 1 } }),
      }),
    );
    expect(f.storage.remove).toHaveBeenCalledWith('old-image');
    expect(f.students.getProfile).toHaveBeenCalledWith('owner');
  });
  it('cleans up the new file and preserves the old image on a concurrent update', async () => {
    const f = fixture(0);
    await expect(
      f.service.change('owner', 'avatar', { buffer: png }),
    ).rejects.toThrow();
    const nextKey = f.storage.write.mock.calls[0][0];
    expect(f.storage.remove).toHaveBeenCalledWith(nextKey);
    expect(f.storage.remove).not.toHaveBeenCalledWith('old-image');
  });
  it('removal clears metadata without writing a replacement', async () => {
    const f = fixture();
    await f.service.change('owner', 'avatar', undefined, true);
    expect(f.storage.write).not.toHaveBeenCalled();
    expect(f.tx.studentProfile.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          avatarStorageKey: null,
          avatarSizeBytes: null,
          avatarMimeType: null,
        }),
      }),
    );
  });
});
