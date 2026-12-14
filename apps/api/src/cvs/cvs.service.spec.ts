import { CvsService } from './cvs.service.js';
import {
  CvStorageError,
  type CvStorageService,
} from './cv-storage.service.js';
import type { DatabaseService } from '../database/database.service.js';
const pdf = Buffer.from('%PDF-1.7\nfixture\n%%EOF');
const file = {
  buffer: pdf,
  size: pdf.length,
  originalname: 'cv.pdf',
  mimetype: 'application/pdf',
};
describe('CV persistence and filesystem failure boundaries', () => {
  const student = vi.fn(),
    create = vi.fn(),
    audit = vi.fn(),
    find = vi.fn(),
    update = vi.fn(),
    active = vi.fn(),
    purge = vi.fn(),
    lock = vi.fn();
  const storage = { write: vi.fn(), read: vi.fn(), remove: vi.fn() };
  const tx = {
    cv: { create, findFirst: find, update, deleteMany: purge },
    cvAnalysis: { count: active },
    auditLog: { create: audit },
    $queryRaw: lock,
  };
  const client = {
    ...tx,
    studentProfile: { findUnique: student },
    $transaction: vi.fn(async (fn: (arg: typeof tx) => unknown) => fn(tx)),
  };
  let service: CvsService;
  beforeEach(() => {
    vi.clearAllMocks();
    student.mockResolvedValue({ id: 'student' });
    create.mockResolvedValue({ id: 'cv' });
    audit.mockResolvedValue({});
    find.mockResolvedValue({ storageKey: 'key', deletedAt: null });
    active.mockResolvedValue(0);
    storage.write.mockResolvedValue(undefined);
    storage.remove.mockResolvedValue(undefined);
    storage.read.mockResolvedValue(pdf);
    service = new CvsService(
      { client } as unknown as DatabaseService,
      storage as unknown as CvStorageService,
    );
  });
  it('does not persist metadata if storage write fails', async () => {
    storage.write.mockRejectedValueOnce(new Error('disk full'));
    await expect(service.upload('owner', file)).rejects.toMatchObject({
      status: 503,
    });
    expect(create).not.toHaveBeenCalled();
  });
  it('removes bytes if the metadata/audit transaction fails', async () => {
    audit.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(service.upload('owner', file)).rejects.toThrow(
      'database unavailable',
    );
    expect(storage.remove).toHaveBeenCalledWith(storage.write.mock.calls[0][0]);
  });
  it('does not touch storage for a missing owner profile', async () => {
    student.mockResolvedValueOnce(null);
    await expect(service.upload('owner', file)).rejects.toMatchObject({
      status: 404,
    });
    expect(storage.write).not.toHaveBeenCalled();
  });
  it('does not read or remove a foreign CV', async () => {
    find.mockResolvedValue(null);
    await expect(service.download('other', 'id')).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.delete('other', 'id')).rejects.toMatchObject({
      status: 404,
    });
    expect(storage.read).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it('hides missing/corrupt storage behind a safe retriable 503', async () => {
    storage.read.mockRejectedValueOnce(new Error('/private/internal/path'));
    await expect(service.download('owner', 'id')).rejects.toMatchObject({
      status: 503,
      response: { code: 'CV_STORAGE_UNAVAILABLE' },
    });
  });
  it('reports a confirmed missing file without exposing its storage path', async () => {
    storage.read.mockRejectedValueOnce(
      new CvStorageError('CV_FILE_NOT_FOUND'),
    );
    await expect(service.download('owner', 'id')).rejects.toMatchObject({
      status: 404,
      response: { code: 'CV_FILE_NOT_FOUND' },
    });
  });
  it('blocks deletion during analysis before changing state or removing bytes', async () => {
    active.mockResolvedValueOnce(1);
    await expect(service.delete('owner', 'id')).rejects.toMatchObject({
      status: 409,
    });
    expect(update).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it('leaves a tombstone when cleanup fails, then retries without another audit event', async () => {
    storage.remove.mockRejectedValueOnce(new Error('disk error'));
    await expect(service.delete('owner', 'id')).rejects.toMatchObject({
      status: 503,
    });
    expect(update).toHaveBeenCalled();
    expect(audit).toHaveBeenCalledTimes(1);
    expect(purge).not.toHaveBeenCalled();
    find.mockResolvedValueOnce({ storageKey: 'key', deletedAt: new Date() });
    await service.delete('owner', 'id');
    expect(audit).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalled();
  });
  it('does not return bytes if deletion begins during the read', async () => {
    find
      .mockResolvedValueOnce({ storageKey: 'key', sizeBytes: pdf.length })
      .mockResolvedValueOnce(null);
    await expect(service.download('owner', 'id')).rejects.toMatchObject({
      status: 404,
    });
  });
});
