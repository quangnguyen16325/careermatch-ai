import { Logger } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { NotificationDispatcher } from './notification-dispatcher.js';
import type { DatabaseService } from '../database/database.service.js';
import type { NotificationsGateway } from './notifications.gateway.js';
describe('committed notification outbox', () => {
  it('logs the failure and backs off scheduled retries', async () => {
    vi.useFakeTimers();
    const error = new Error('Database connection unavailable');
    const db = {
      client: { $transaction: vi.fn().mockRejectedValue(error) },
    };
    const dispatcher = new NotificationDispatcher(
      db as unknown as DatabaseService,
      {} as NotificationsGateway,
    );
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

    try {
      dispatcher.onModuleInit();
      await vi.advanceTimersByTimeAsync(1000);
      expect(db.client.$transaction).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        'Notification delivery deferred; inbox remains authoritative.',
        expect.stringContaining('Database connection unavailable'),
      );

      await vi.advanceTimersByTimeAsync(1000);
      expect(db.client.$transaction).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1000);
      expect(db.client.$transaction).toHaveBeenCalledTimes(2);
    } finally {
      dispatcher.onModuleDestroy();
      warn.mockRestore();
      vi.useRealTimers();
    }
  });

  it('marks claimed events only after delivery and lets failures retry', async () => {
    const tx = {
      $queryRaw: vi
        .fn()
        .mockResolvedValue([
          { id: 1n, userId: 'user', event: 'created', payload: { id: 'note' } },
        ]),
      notification: { count: vi.fn().mockResolvedValue(3) },
      $executeRaw: vi.fn(),
    };
    const db = {
      client: {
        $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(tx),
        ),
      },
    };
    const gateway = {
      deliverCommitted: vi
        .fn()
        .mockRejectedValueOnce(new Error('Redis unavailable'))
        .mockResolvedValue(undefined),
    };
    const dispatcher = new NotificationDispatcher(
      db as unknown as DatabaseService,
      gateway as unknown as NotificationsGateway,
    );
    await expect(dispatcher.flush()).rejects.toThrow('Redis unavailable');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    await dispatcher.flush();
    expect(gateway.deliverCommitted).toHaveBeenCalledWith(
      'user',
      'created',
      { id: 'note' },
      3,
    );
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
  });
});
