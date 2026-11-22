import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { DatabaseService } from '../database/database.service.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationType } from '../generated/prisma/enums.js';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let mockDb: {
    client: {
      notification: {
        findMany: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
        delete: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
      };
    };
  };
  let mockGateway: {
    sendNotificationToUser: ReturnType<typeof vi.fn>;
    emitUnreadCount: ReturnType<typeof vi.fn>;
    emitNotificationRead: ReturnType<typeof vi.fn>;
  };

  const userId = '00000000-0000-0000-0000-000000000001';
  const otherUserId = '00000000-0000-0000-0000-000000000002';
  const notificationId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    mockDb = {
      client: {
        notification: {
          findMany: vi.fn(),
          findUnique: vi.fn(),
          count: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          delete: vi.fn(),
          create: vi.fn(),
        },
      },
    };

    mockGateway = {
      sendNotificationToUser: vi.fn(),
      emitUnreadCount: vi.fn(),
      emitNotificationRead: vi.fn(),
    };

    service = new NotificationsService(
      mockDb as unknown as DatabaseService,
      mockGateway as unknown as NotificationsGateway,
    );
  });

  describe('getUserNotifications', () => {
    it('returns paginated notifications with default parameters and unreadCount', async () => {
      const mockItems = [
        {
          id: notificationId,
          userId,
          type: NotificationType.APPLICATION_SHORTLISTED,
          title: 'Shortlisted',
          body: 'You have been shortlisted',
          data: { jobId: 'job-1' },
          readAt: null,
          createdAt: new Date('2026-11-22T10:00:00Z'),
        },
      ];

      mockDb.client.notification.findMany.mockResolvedValue(mockItems);
      mockDb.client.notification.count.mockResolvedValueOnce(1); // total
      mockDb.client.notification.count.mockResolvedValueOnce(1); // unreadCount

      const result = await service.getUserNotifications(userId, {});

      expect(mockDb.client.notification.findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(result).toEqual({
        items: mockItems,
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
        unreadCount: 1,
      });
    });

    it('filters by unreadOnly and type when provided', async () => {
      mockDb.client.notification.findMany.mockResolvedValue([]);
      mockDb.client.notification.count.mockResolvedValueOnce(0);
      mockDb.client.notification.count.mockResolvedValueOnce(0);

      await service.getUserNotifications(userId, {
        page: 2,
        limit: 10,
        unreadOnly: true,
        type: NotificationType.INTERVIEW_INVITATION,
      });

      expect(mockDb.client.notification.findMany).toHaveBeenCalledWith({
        where: {
          userId,
          readAt: null,
          type: NotificationType.INTERVIEW_INVITATION,
        },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
    });
  });

  describe('getUnreadCount', () => {
    it('returns the count of unread notifications for the user', async () => {
      mockDb.client.notification.count.mockResolvedValue(5);

      const result = await service.getUnreadCount(userId);

      expect(mockDb.client.notification.count).toHaveBeenCalledWith({
        where: { userId, readAt: null },
      });
      expect(result).toEqual({ unreadCount: 5 });
    });
  });

  describe('getNotificationById', () => {
    it('returns the notification if it belongs to the user', async () => {
      const mockNotification = {
        id: notificationId,
        userId,
        title: 'Interview confirmed',
        readAt: null,
      };
      mockDb.client.notification.findUnique.mockResolvedValue(mockNotification);

      const result = await service.getNotificationById(userId, notificationId);

      expect(mockDb.client.notification.findUnique).toHaveBeenCalledWith({
        where: { id: notificationId },
      });
      expect(result).toEqual(mockNotification);
    });

    it('throws NotFoundException if notification does not exist', async () => {
      mockDb.client.notification.findUnique.mockResolvedValue(null);

      await expect(
        service.getNotificationById(userId, notificationId),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException if notification belongs to another user', async () => {
      mockDb.client.notification.findUnique.mockResolvedValue({
        id: notificationId,
        userId: otherUserId,
      });

      await expect(
        service.getNotificationById(userId, notificationId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('markAsRead', () => {
    it('updates readAt if the notification is currently unread and notifies gateway', async () => {
      const unreadNotification = {
        id: notificationId,
        userId,
        readAt: null,
      };
      const readNotification = {
        ...unreadNotification,
        readAt: new Date(),
      };

      mockDb.client.notification.findUnique.mockResolvedValue(unreadNotification);
      mockDb.client.notification.update.mockResolvedValue(readNotification);
      mockDb.client.notification.count.mockResolvedValue(2);

      const result = await service.markAsRead(userId, notificationId);

      expect(mockDb.client.notification.update).toHaveBeenCalledWith({
        where: { id: notificationId },
        data: { readAt: expect.any(Date) },
      });
      expect(mockGateway.emitNotificationRead).toHaveBeenCalledWith(userId, {
        id: notificationId,
        unreadCount: 2,
      });
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(userId, 2);
      expect(result).toEqual(readNotification);
    });

    it('is idempotent: returns existing notification if already read without updating', async () => {
      const existingReadDate = new Date('2026-11-20T10:00:00Z');
      const alreadyRead = {
        id: notificationId,
        userId,
        readAt: existingReadDate,
      };

      mockDb.client.notification.findUnique.mockResolvedValue(alreadyRead);

      const result = await service.markAsRead(userId, notificationId);

      expect(mockDb.client.notification.update).not.toHaveBeenCalled();
      expect(mockGateway.emitNotificationRead).not.toHaveBeenCalled();
      expect(result).toEqual(alreadyRead);
    });

    it('throws NotFoundException if notification does not belong to user', async () => {
      mockDb.client.notification.findUnique.mockResolvedValue({
        id: notificationId,
        userId: otherUserId,
      });

      await expect(service.markAsRead(userId, notificationId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('markAllAsRead', () => {
    it('marks all unread notifications of the user as read and notifies gateway', async () => {
      mockDb.client.notification.updateMany.mockResolvedValue({ count: 4 });
      mockDb.client.notification.count.mockResolvedValue(0);

      const result = await service.markAllAsRead(userId);

      expect(mockDb.client.notification.updateMany).toHaveBeenCalledWith({
        where: { userId, readAt: null },
        data: { readAt: expect.any(Date) },
      });
      expect(mockGateway.emitNotificationRead).toHaveBeenCalledWith(userId, {
        updatedCount: 4,
        unreadCount: 0,
      });
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(userId, 0);
      expect(result).toEqual({ updatedCount: 4 });
    });

    it('marks specific unread notifications as read when ids are provided', async () => {
      const ids = [notificationId, '22222222-2222-2222-2222-222222222222'];
      mockDb.client.notification.updateMany.mockResolvedValue({ count: 2 });
      mockDb.client.notification.count.mockResolvedValue(1);

      const result = await service.markAllAsRead(userId, ids);

      expect(mockDb.client.notification.updateMany).toHaveBeenCalledWith({
        where: { userId, readAt: null, id: { in: ids } },
        data: { readAt: expect.any(Date) },
      });
      expect(mockGateway.emitNotificationRead).toHaveBeenCalledWith(userId, {
        updatedCount: 2,
        unreadCount: 1,
      });
      expect(result).toEqual({ updatedCount: 2 });
    });
  });

  describe('deleteNotification', () => {
    it('deletes notification if owned by user and updates unread count via gateway', async () => {
      mockDb.client.notification.findUnique.mockResolvedValue({
        id: notificationId,
        userId,
      });
      mockDb.client.notification.delete.mockResolvedValue({ id: notificationId });
      mockDb.client.notification.count.mockResolvedValue(1);

      const result = await service.deleteNotification(userId, notificationId);

      expect(mockDb.client.notification.delete).toHaveBeenCalledWith({
        where: { id: notificationId },
      });
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(userId, 1);
      expect(result).toEqual({ success: true });
    });

    it('throws NotFoundException if notification belongs to another user', async () => {
      mockDb.client.notification.findUnique.mockResolvedValue({
        id: notificationId,
        userId: otherUserId,
      });

      await expect(
        service.deleteNotification(userId, notificationId),
      ).rejects.toThrow(NotFoundException);
      expect(mockDb.client.notification.delete).not.toHaveBeenCalled();
    });
  });

  describe('createNotification', () => {
    it('persists notification event and broadcasts to target user via gateway', async () => {
      const dto = {
        userId,
        type: NotificationType.JOB_RECOMMENDATION,
        title: 'New Job Match',
        body: 'We found a new job matching your profile',
        data: { jobId: 'job-123' },
      };

      const created = { id: notificationId, ...dto, readAt: null, createdAt: new Date() };
      mockDb.client.notification.create.mockResolvedValue(created);
      mockDb.client.notification.count.mockResolvedValue(3);

      const result = await service.createNotification(dto);

      expect(mockDb.client.notification.create).toHaveBeenCalledWith({
        data: {
          userId: dto.userId,
          type: dto.type,
          title: dto.title,
          body: dto.body,
          data: dto.data,
        },
      });
      expect(mockGateway.sendNotificationToUser).toHaveBeenCalledWith(dto.userId, created);
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(dto.userId, 3);
      expect(result).toEqual(created);
    });

    it('supports custom transaction client tx', async () => {
      const mockTx = {
        notification: {
          create: vi.fn().mockResolvedValue({ id: notificationId }),
        },
      };

      const dto = {
        userId,
        type: NotificationType.APPLICATION_ACCEPTED,
        title: 'Offer Extended',
        body: 'Congratulations!',
      };

      await service.createNotification(dto, mockTx as any);

      expect(mockTx.notification.create).toHaveBeenCalledWith({
        data: {
          userId: dto.userId,
          type: dto.type,
          title: dto.title,
          body: dto.body,
          data: undefined,
        },
      });
      expect(mockDb.client.notification.create).not.toHaveBeenCalled();
    });

    it('throws BadRequestException if foreign key user does not exist (P2003)', async () => {
      const p2003Error = { code: 'P2003', message: 'Foreign key constraint failed' };
      mockDb.client.notification.create.mockRejectedValue(p2003Error);

      await expect(
        service.createNotification({
          userId: 'non-existent-user',
          type: NotificationType.NEW_REPORT,
          title: 'Report',
          body: 'Report received',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
