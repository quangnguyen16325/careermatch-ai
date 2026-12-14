import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CvAnalysisWorker } from './cv-analysis.worker.js';
import type { CvAnalysisClient } from './cv-analysis-client.js';
import type { CvStorageService } from './cv-storage.service.js';
import type { DatabaseService } from '../database/database.service.js';

describe('CV analysis worker dispatch retries', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('backs off after database failures and retries without dropping the queue', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(0));
    const findMany = vi.fn().mockRejectedValue(new Error('Database unavailable'));
    const worker = new CvAnalysisWorker(
      { client: { cvAnalysis: { findMany } } } as unknown as DatabaseService,
      {} as CvStorageService,
      {} as CvAnalysisClient,
      { get: () => 'true' } as unknown as ConfigService,
    );
    const errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    try {
      await worker.tick();
      expect(findMany).toHaveBeenCalledTimes(1);

      await worker.tick();
      expect(findMany).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1999);
      await worker.tick();
      expect(findMany).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1);
      await worker.tick();
      expect(findMany).toHaveBeenCalledTimes(2);
    } finally {
      await worker.onModuleDestroy();
      errorLog.mockRestore();
    }
  });
});
