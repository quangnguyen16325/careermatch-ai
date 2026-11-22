import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Notification } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Retrieves paginated notifications for the user with optional unreadOnly and type filters.
   */
  async getUserNotifications(userId: string, query: QueryNotificationsDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      userId,
    };

    if (query.unreadOnly) {
      where.readAt = null;
    }

    if (query.type) {
      where.type = query.type;
    }

    const [items, total, unreadCount] = await Promise.all([
      this.db.client.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.db.client.notification.count({ where }),
      this.db.client.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      unreadCount,
    };
  }

  /**
   * Retrieves the count of unread notifications for a user.
   */
  async getUnreadCount(userId: string) {
    const unreadCount = await this.db.client.notification.count({
      where: { userId, readAt: null },
    });

    return { unreadCount };
  }

  /**
   * Retrieves a specific notification by ID, ensuring user ownership.
   */
  async getNotificationById(userId: string, id: string) {
    const notification = await this.db.client.notification.findUnique({
      where: { id },
    });

    if (!notification || notification.userId !== userId) {
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found',
      });
    }

    return notification;
  }

  /**
   * Marks a specific notification as read. Idempotent if already read.
   */
  async markAsRead(userId: string, id: string) {
    const notification = await this.getNotificationById(userId, id);

    if (notification.readAt) {
      return notification;
    }

    await this.db.client.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    const updated = await this.getNotificationById(userId, id);

    return updated;
  }

  /**
   * Marks all unread notifications (or specific provided IDs) as read.
   */
  async markAllAsRead(userId: string, ids?: string[]) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      readAt: null,
    };

    if (ids && ids.length > 0) {
      where.id = { in: ids };
    }

    const result = await this.db.client.notification.updateMany({
      where,
      data: { readAt: new Date() },
    });

    return { updatedCount: result.count };
  }

  /**
   * Deletes a notification belonging to the user.
   */
  async deleteNotification(userId: string, id: string) {
    await this.getNotificationById(userId, id);

    await this.db.client.notification.delete({
      where: { id },
    });

    return { success: true };
  }

  /**
   * Programmatic helper to persist a notification event into the database
   * and enqueue post-commit delivery via the database notification trigger.
   */
  async createNotification(
    dto: CreateNotificationDto,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.db.client;

    try {
      const data = {
        userId: dto.userId,
        type: dto.type,
        title: dto.title,
        body: dto.body,
        data: dto.data ? (dto.data as Prisma.InputJsonValue) : undefined,
      };
      const created = dto.eventKey
        ? (
            await client.$queryRaw<Notification[]>`
            INSERT INTO "Notification" ("id","userId","eventKey","type","title","body","data","createdAt")
            VALUES (gen_random_uuid(),${dto.userId}::uuid,${dto.eventKey},${dto.type}::"NotificationType",${dto.title},${dto.body},${dto.data ? JSON.stringify(dto.data) : null}::jsonb,now())
            ON CONFLICT ("userId","eventKey") DO UPDATE SET "eventKey"=EXCLUDED."eventKey"
            RETURNING *
          `
          )[0]
        : await client.notification.create({ data });

      // Database trigger enqueues delivery atomically; only committed events are dispatched.

      return created;
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        ((error as { code: string }).code === 'P2003' ||
          ((error as { code: string; meta?: { code?: string } }).code ===
            'P2010' &&
            (error as { meta?: { code?: string } }).meta?.code === '23503'))
      ) {
        throw new BadRequestException({
          code: 'USER_NOT_FOUND',
          message: 'Target user does not exist',
        });
      }
      throw error;
    }
  }
}
