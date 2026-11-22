import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { UserRole } from '../generated/prisma/enums.js';

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let service: {
    getUserNotifications: ReturnType<typeof vi.fn>;
    getUnreadCount: ReturnType<typeof vi.fn>;
    getNotificationById: ReturnType<typeof vi.fn>;
    markAsRead: ReturnType<typeof vi.fn>;
    markAllAsRead: ReturnType<typeof vi.fn>;
    deleteNotification: ReturnType<typeof vi.fn>;
  };

  const mockUser = {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'test@careermatch.local',
    role: UserRole.STUDENT,
    status: 'ACTIVE' as const,
  };

  const notificationId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    service = {
      getUserNotifications: vi.fn(),
      getUnreadCount: vi.fn(),
      getNotificationById: vi.fn(),
      markAsRead: vi.fn(),
      markAllAsRead: vi.fn(),
      deleteNotification: vi.fn(),
    };

    controller = new NotificationsController(
      service as unknown as NotificationsService,
    );
  });

  it('delegates getNotifications to service with user id and query', async () => {
    const query = { page: 1, limit: 10, unreadOnly: true };
    service.getUserNotifications.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1,
      unreadCount: 0,
    });

    const result = await controller.getNotifications(mockUser, query);

    expect(service.getUserNotifications).toHaveBeenCalledWith(
      mockUser.id,
      query,
    );
    expect(result.total).toBe(0);
  });

  it('delegates getUnreadCount to service with user id', async () => {
    service.getUnreadCount.mockResolvedValue({ unreadCount: 3 });

    const result = await controller.getUnreadCount(mockUser);

    expect(service.getUnreadCount).toHaveBeenCalledWith(mockUser.id);
    expect(result).toEqual({ unreadCount: 3 });
  });

  it('delegates markAllAsReadPatch to service', async () => {
    service.markAllAsRead.mockResolvedValue({ updatedCount: 4 });

    const result = await controller.markAllAsReadPatch(mockUser);

    expect(service.markAllAsRead).toHaveBeenCalledWith(mockUser.id);
    expect(result).toEqual({ updatedCount: 4 });
  });

  it('delegates markAllAsReadPost to service', async () => {
    service.markAllAsRead.mockResolvedValue({ updatedCount: 4 });

    const result = await controller.markAllAsReadPost(mockUser);

    expect(service.markAllAsRead).toHaveBeenCalledWith(mockUser.id);
    expect(result).toEqual({ updatedCount: 4 });
  });

  it('delegates batchMarkAsRead with specific ids to service', async () => {
    const ids = [notificationId];
    service.markAllAsRead.mockResolvedValue({ updatedCount: 1 });

    const result = await controller.batchMarkAsRead(mockUser, { ids });

    expect(service.markAllAsRead).toHaveBeenCalledWith(mockUser.id, ids);
    expect(result).toEqual({ updatedCount: 1 });
  });

  it('delegates getNotificationById to service with user id and param id', async () => {
    const mockItem = {
      id: notificationId,
      userId: mockUser.id,
      title: 'Shortlisted',
    };
    service.getNotificationById.mockResolvedValue(mockItem);

    const result = await controller.getNotificationById(
      mockUser,
      notificationId,
    );

    expect(service.getNotificationById).toHaveBeenCalledWith(
      mockUser.id,
      notificationId,
    );
    expect(result).toEqual(mockItem);
  });

  it('delegates markAsRead to service with user id and param id', async () => {
    const updated = {
      id: notificationId,
      userId: mockUser.id,
      readAt: new Date(),
    };
    service.markAsRead.mockResolvedValue(updated);

    const result = await controller.markAsRead(mockUser, notificationId);

    expect(service.markAsRead).toHaveBeenCalledWith(
      mockUser.id,
      notificationId,
    );
    expect(result).toEqual(updated);
  });

  it('delegates deleteNotification to service with user id and param id', async () => {
    service.deleteNotification.mockResolvedValue({ success: true });

    const result = await controller.deleteNotification(
      mockUser,
      notificationId,
    );

    expect(service.deleteNotification).toHaveBeenCalledWith(
      mockUser.id,
      notificationId,
    );
    expect(result).toEqual({ success: true });
  });
});
