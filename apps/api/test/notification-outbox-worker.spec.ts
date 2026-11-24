import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotificationDispatcher } from '../src/notifications/notification-dispatcher.js';
import { DatabaseService } from '../src/database/database.service.js';
import { NotificationsGateway } from '../src/notifications/notifications.gateway.js';

describe('Transactional Notification Outbox & Dispatcher Invariants [CM-028, CM-030]', () => {
  let dispatcher: NotificationDispatcher;
  let mockDb: any;
  let mockGateway: any;
  let mockTx: any;

  beforeEach(() => {
    mockTx = {
      $queryRaw: vi.fn(),
      $executeRaw: vi.fn(),
      notification: {
        count: vi.fn().mockResolvedValue(2),
      },
    };

    mockDb = {
      client: {
        $transaction: vi.fn().mockImplementation(async (callback: any) => {
          return await callback(mockTx);
        }),
      },
    };

    mockGateway = {
      deliverCommitted: vi.fn().mockResolvedValue(undefined),
    };

    dispatcher = new NotificationDispatcher(
      mockDb as unknown as DatabaseService,
      mockGateway as unknown as NotificationsGateway,
    );
  });

  describe('Outbox Sequential Processing & Delivery', () => {
    it('dispatches committed outbox events, updates processedAt timestamp, and purges stale records', async () => {
      const mockEvents = [
        {
          id: BigInt(101),
          userId: 'user-uuid-1',
          event: 'created',
          payload: { title: 'Application Accepted', content: 'Congratulations!' },
        },
        {
          id: BigInt(102),
          userId: 'user-uuid-2',
          event: 'created',
          payload: { title: 'Interview Scheduled', content: 'Meeting link ready' },
        },
      ];

      mockTx.$queryRaw.mockResolvedValue(mockEvents);

      await dispatcher.flush();

      // Assert database transaction was opened with 30s timeout
      expect(mockDb.client.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { timeout: 30000 },
      );

      // Assert deliverCommitted called for each event with accurate unread count
      expect(mockGateway.deliverCommitted).toHaveBeenCalledTimes(2);
      expect(mockGateway.deliverCommitted).toHaveBeenNthCalledWith(
        1,
        'user-uuid-1',
        'created',
        mockEvents[0].payload,
        2,
      );
      expect(mockGateway.deliverCommitted).toHaveBeenNthCalledWith(
        2,
        'user-uuid-2',
        'created',
        mockEvents[1].payload,
        2,
      );

      // Assert processedAt update was executed for each event + 1 retention cleanup
      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(3);
    });

    it('bypasses execution gracefully when outbox queue is empty', async () => {
      mockTx.$queryRaw.mockResolvedValue([]);

      await dispatcher.flush();

      expect(mockGateway.deliverCommitted).not.toHaveBeenCalled();
      // Only retention purge is called
      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('Concurrency & Re-entrancy Guard', () => {
    it('prevents overlapping worker runs when a flush operation is already active', async () => {
      // Simulate long-running transaction
      let finishFirstRun: () => void = () => {};
      const slowPromise = new Promise<void>((resolve) => {
        finishFirstRun = resolve;
      });

      mockDb.client.$transaction.mockImplementationOnce(async () => {
        await slowPromise;
        return [];
      });

      // Start first flush (will block on slowPromise)
      const firstFlush = dispatcher.flush();

      // Attempt second flush concurrently while first is busy
      const secondFlush = dispatcher.flush();

      // Second flush should immediately return without opening a second transaction
      await secondFlush;
      expect(mockDb.client.$transaction).toHaveBeenCalledTimes(1);

      // Resolve first run
      finishFirstRun();
      await firstFlush;
    });
  });
});
