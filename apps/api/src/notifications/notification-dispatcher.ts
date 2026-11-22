import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { NotificationsGateway } from './notifications.gateway.js';

@Injectable()
export class NotificationDispatcher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationDispatcher.name);
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(
    private readonly db: DatabaseService,
    private readonly gateway: NotificationsGateway,
  ) {}
  onModuleInit() {
    this.timer = setInterval(
      () =>
        void this.flush().catch(() =>
          this.logger.warn(
            'Notification delivery deferred; inbox remains authoritative.',
          ),
        ),
      1000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.db.client.$transaction(
        async (tx) => {
          // Locked claims are shared across API instances. Only committed events are visible.
          const events = await tx.$queryRaw<
            {
              id: bigint;
              userId: string;
              event: string;
              payload: Record<string, unknown>;
            }[]
          >`SELECT "id","userId","event","payload" FROM "NotificationOutbox" WHERE "processedAt" IS NULL ORDER BY "id" LIMIT 25 FOR UPDATE SKIP LOCKED`;
          for (const event of events) {
            const unreadCount = await tx.notification.count({
              where: { userId: event.userId, readAt: null },
            });
            await this.gateway.deliverCommitted(
              event.userId,
              event.event,
              event.payload,
              unreadCount,
            );
            await tx.$executeRaw`UPDATE "NotificationOutbox" SET "processedAt"=clock_timestamp() WHERE "id"=${event.id}`;
          }
          await tx.$executeRaw`DELETE FROM "NotificationOutbox" WHERE "id" IN (SELECT "id" FROM "NotificationOutbox" WHERE "processedAt" < now()-interval '1 day' LIMIT 100)`;
        },
        { timeout: 30000 },
      );
    } finally {
      this.busy = false;
    }
  }
}
