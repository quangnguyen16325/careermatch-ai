import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { CvAnalysisClient } from './cv-analysis-client.js';
import { CvAnalysisService } from './cv-analysis.service.js';
import type { DatabaseService } from '../database/database.service.js';
import { CvStorageError, type CvStorageService } from './cv-storage.service.js';

describe('CV analysis storage preflight', () => {
  it('does not queue analysis when the owned CV file is missing', async () => {
    const cvId = '10000000-0000-4000-8000-000000000001';
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: cvId }]),
      cv: {
        findFirst: vi.fn().mockResolvedValue({
          id: cvId,
          storageKey: '20000000-0000-4000-8000-000000000001',
          sizeBytes: 128,
        }),
      },
      cvAnalysis: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn(),
      },
      auditLog: { create: vi.fn() },
    };
    const db = {
      client: {
        $transaction: vi.fn((work: (transaction: typeof tx) => unknown) =>
          work(tx),
        ),
      },
    };
    const storage = {
      verify: vi.fn().mockRejectedValue(new CvStorageError('CV_FILE_NOT_FOUND')),
    };
    const service = new CvAnalysisService(
      db as unknown as DatabaseService,
      {
        get: (_key: string, fallback?: string) => fallback ?? 'mock',
      } as unknown as ConfigService,
      {} as CvAnalysisClient,
      storage as unknown as CvStorageService,
    );

    const thrown = await service
      .start('owned-student', cvId, false)
      .catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(NotFoundException);
    if (!(thrown instanceof NotFoundException))
      throw new Error('Expected missing storage to produce a 404 response.');
    expect(thrown.getResponse()).toEqual({ code: 'CV_FILE_NOT_FOUND' });
    expect(storage.verify).toHaveBeenCalledWith(
      '20000000-0000-4000-8000-000000000001',
      128,
    );
    expect(tx.cvAnalysis.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
});
