import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CvsService } from '../src/cvs/cvs.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { CvStorageService } from '../src/cvs/cv-storage.service.js';

describe('Private CV Storage Atomic Lifecycle & Concurrency Invariants [CM-044, CM-046, CM-030]', () => {
  let service: CvsService;
  let mockDb: any;
  let mockStorage: any;
  let mockTx: any;

  const userId = '11111111-2222-4333-8444-555555555555';
  const cvId = '99999999-8888-4777-8666-555555555555';

  beforeEach(() => {
    mockTx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: cvId }]),
      cv: {
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      cvAnalysis: {
        count: vi.fn().mockResolvedValue(0),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-123' }),
      },
    };

    mockDb = {
      client: {
        studentProfile: {
          findUnique: vi.fn().mockResolvedValue({ id: 'student-profile-001' }),
        },
        cv: {
          findFirst: vi.fn(),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        $transaction: vi.fn().mockImplementation(async (callback: any) => {
          if (typeof callback === 'function') {
            return await callback(mockTx);
          }
          return callback;
        }),
      },
    };

    mockStorage = {
      write: vi.fn().mockResolvedValue(undefined),
      read: vi.fn().mockResolvedValue(Buffer.from('PDF_BYTES')),
      remove: vi.fn().mockResolvedValue(undefined),
    };

    service = new CvsService(
      mockDb as unknown as DatabaseService,
      mockStorage as unknown as CvStorageService,
    );
  });

  describe('Upload Transaction Failure & Storage Compensation Rollback', () => {
    it('unlinks uncommitted disk bytes when the database insertion transaction fails', async () => {
      // Valid PDF buffer fixture
      const validPdfBuffer = Buffer.from(
        '%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n',
      );
      const cvUpload = {
        originalname: 'Nguyen_Van_A_CV.pdf',
        mimetype: 'application/pdf',
        buffer: validPdfBuffer,
        size: validPdfBuffer.length,
      };

      // Mock database transaction failure (e.g. database disconnect)
      mockDb.client.$transaction.mockRejectedValueOnce(
        new Error('Database transaction deadlocked or connection aborted'),
      );

      await expect(service.upload(userId, cvUpload)).rejects.toThrow(
        'Database transaction deadlocked or connection aborted',
      );

      // Verify physical disk file was written first
      expect(mockStorage.write).toHaveBeenCalledTimes(1);

      // Verify compensation rollback unlinked the uncommitted file
      expect(mockStorage.remove).toHaveBeenCalledTimes(1);
      const writtenKey = mockStorage.write.mock.calls[0][0];
      expect(mockStorage.remove).toHaveBeenCalledWith(writtenKey);
    });

    it('throws ServiceUnavailableException when physical disk storage write encounters IO errors', async () => {
      const validPdfBuffer = Buffer.from(
        '%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n',
      );
      const cvUpload = {
        originalname: 'Resume.pdf',
        mimetype: 'application/pdf',
        buffer: validPdfBuffer,
        size: validPdfBuffer.length,
      };

      // Mock storage write IO failure (e.g. disk full, read-only filesystem)
      mockStorage.write.mockRejectedValueOnce(new Error('ENOSPC: no space left on device'));

      await expect(service.upload(userId, cvUpload)).rejects.toMatchObject({
        status: 503,
        response: { code: 'CV_STORAGE_UNAVAILABLE' },
      });
    });

    it('throws NotFoundException when candidate user has no registered student profile', async () => {
      const validPdfBuffer = Buffer.from(
        '%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n',
      );
      const cvUpload = {
        originalname: 'Resume.pdf',
        mimetype: 'application/pdf',
        buffer: validPdfBuffer,
        size: validPdfBuffer.length,
      };

      // Mock student profile not found
      mockDb.client.studentProfile.findUnique.mockResolvedValueOnce(null);

      await expect(service.upload(userId, cvUpload)).rejects.toMatchObject({
        status: 404,
        response: { code: 'RESOURCE_NOT_FOUND' },
      });
    });
  });

  describe('Concurrent Deletion vs Active AI Analysis Conflict Protection', () => {
    it('blocks CV deletion with HTTP 409 Conflict when AI analysis is actively QUEUED or PROCESSING', async () => {
      mockTx.cv.findFirst.mockResolvedValue({
        storageKey: 'storage-key-uuid',
        deletedAt: null,
      });

      // Active AI analysis running
      mockTx.cvAnalysis.count.mockResolvedValue(1);

      await expect(service.delete(userId, cvId)).rejects.toThrow(ConflictException);

      try {
        await service.delete(userId, cvId);
      } catch (err: any) {
        expect(err.getStatus()).toBe(409);
        expect(err.getResponse()).toEqual({
          code: 'CV_ANALYSIS_IN_PROGRESS',
        });
      }

      // Assert physical file is NEVER unlinked when active analysis is in flight
      expect(mockStorage.remove).not.toHaveBeenCalled();
    });

    it('proceeds with soft deletion and audit logging when no active AI tasks exist', async () => {
      mockTx.cv.findFirst.mockResolvedValue({
        storageKey: 'storage-key-uuid',
        deletedAt: null,
      });
      mockTx.cvAnalysis.count.mockResolvedValue(0);

      await service.delete(userId, cvId);

      // Verify soft deletion timestamp update
      expect(mockTx.cv.update).toHaveBeenCalledWith({
        where: { id: cvId },
        data: { deletedAt: expect.any(Date) },
      });

      // Verify immutable audit log record
      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: userId,
          action: 'CV_DELETED',
          entity: 'Cv',
          entityId: cvId,
        },
      });

      // Verify physical file removal
      expect(mockStorage.remove).toHaveBeenCalledWith('storage-key-uuid');
    });
  });

  describe('Double-Checked Ownership Download Race Defense', () => {
    it('rejects download and suppresses bytes if file was concurrently deleted during disk read', async () => {
      // First check succeeds
      mockDb.client.cv.findFirst
        .mockResolvedValueOnce({
          id: cvId,
          originalName: 'Resume.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1000,
          storageKey: 'key-123',
        })
        // Second check fails (concurrent delete marked deletedAt !== null)
        .mockResolvedValueOnce(null);

      await expect(service.download(userId, cvId)).rejects.toThrow(
        NotFoundException,
      );

      // Verify storage was read, but returned bytes were blocked from client response
      expect(mockStorage.read).toHaveBeenCalledTimes(1);
    });
  });
});
