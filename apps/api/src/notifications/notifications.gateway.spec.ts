import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NotificationsGateway } from './notifications.gateway.js';
import { SessionService } from '../auth/session.service.js';
import { UserRole } from '../generated/prisma/enums.js';

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;
  let mockSessionService: {
    me: ReturnType<typeof vi.fn>;
  };
  let mockServer: {
    to: ReturnType<typeof vi.fn>;
  };
  let mockRoomEmitter: {
    emit: ReturnType<typeof vi.fn>;
  };

  const userId = '00000000-0000-0000-0000-000000000001';

  beforeEach(() => {
    mockSessionService = {
      me: vi.fn(),
    };

    mockRoomEmitter = {
      emit: vi.fn(),
    };

    mockServer = {
      to: vi.fn().mockReturnValue(mockRoomEmitter),
    };

    gateway = new NotificationsGateway(
      mockSessionService as unknown as SessionService,
    );
    gateway.server = mockServer as any;
  });

  describe('handleConnection', () => {
    it('authenticates valid token from handshake.auth and joins user room', async () => {
      const mockSocket: any = {
        id: 'socket-1',
        handshake: {
          auth: { token: 'valid-token' },
          headers: {},
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      const mockUser = {
        id: userId,
        email: 'student@example.com',
        role: UserRole.STUDENT,
      };

      mockSessionService.me.mockResolvedValue(mockUser);

      await gateway.handleConnection(mockSocket);

      expect(mockSessionService.me).toHaveBeenCalledWith('Bearer valid-token');
      expect(mockSocket.data.user).toEqual(mockUser);
      expect(mockSocket.join).toHaveBeenCalledWith(`user:${userId}`);
      expect(mockSocket.join).toHaveBeenCalledWith(userId);
      expect(mockSocket.emit).toHaveBeenCalledWith('connected', {
        status: 'ok',
        userId,
      });
      expect(mockSocket.disconnect).not.toHaveBeenCalled();
    });

    it('authenticates valid token from headers.authorization', async () => {
      const mockSocket: any = {
        id: 'socket-2',
        handshake: {
          auth: {},
          headers: { authorization: 'Bearer header-token' },
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      mockSessionService.me.mockResolvedValue({ id: userId, role: UserRole.EMPLOYER });

      await gateway.handleConnection(mockSocket);

      expect(mockSessionService.me).toHaveBeenCalledWith('Bearer header-token');
      expect(mockSocket.join).toHaveBeenCalledWith(`user:${userId}`);
    });

    it('rejects connection and disconnects when token is missing', async () => {
      const mockSocket: any = {
        id: 'socket-3',
        handshake: {
          auth: {},
          headers: {},
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      await gateway.handleConnection(mockSocket);

      expect(mockSocket.emit).toHaveBeenCalledWith('error', {
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Authentication token required',
      });
      expect(mockSocket.disconnect).toHaveBeenCalledWith(true);
      expect(mockSocket.join).not.toHaveBeenCalled();
    });

    it('rejects connection and disconnects when token is invalid or expired', async () => {
      const mockSocket: any = {
        id: 'socket-4',
        handshake: {
          auth: { token: 'invalid-token' },
          headers: {},
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      mockSessionService.me.mockRejectedValue(new Error('Invalid token'));

      await gateway.handleConnection(mockSocket);

      expect(mockSocket.emit).toHaveBeenCalledWith('error', {
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Invalid or expired token',
      });
      expect(mockSocket.disconnect).toHaveBeenCalledWith(true);
      expect(mockSocket.join).not.toHaveBeenCalled();
    });
  });

  describe('handleDisconnect', () => {
    it('handles socket disconnect gracefully without throwing', () => {
      const mockSocket: any = {
        id: 'socket-5',
        data: { user: { id: userId } },
      };

      expect(() => gateway.handleDisconnect(mockSocket)).not.toThrow();
    });
  });

  describe('sendNotificationToUser', () => {
    it('emits notification and notification:new events to user room', () => {
      const notification = { id: 'notif-1', title: 'Test' };

      gateway.sendNotificationToUser(userId, notification);

      expect(mockServer.to).toHaveBeenCalledWith(`user:${userId}`);
      expect(mockRoomEmitter.emit).toHaveBeenCalledWith('notification', notification);
      expect(mockRoomEmitter.emit).toHaveBeenCalledWith('notification:new', notification);
    });
  });

  describe('emitUnreadCount', () => {
    it('emits notification:unread-count event with count to user room', () => {
      gateway.emitUnreadCount(userId, 4);

      expect(mockServer.to).toHaveBeenCalledWith(`user:${userId}`);
      expect(mockRoomEmitter.emit).toHaveBeenCalledWith('notification:unread-count', {
        unreadCount: 4,
      });
    });
  });

  describe('emitNotificationRead', () => {
    it('emits notification:read event to user room', () => {
      gateway.emitNotificationRead(userId, { id: 'notif-1', unreadCount: 3 });

      expect(mockServer.to).toHaveBeenCalledWith(`user:${userId}`);
      expect(mockRoomEmitter.emit).toHaveBeenCalledWith('notification:read', {
        id: 'notif-1',
        unreadCount: 3,
      });
    });
  });

  describe('ping', () => {
    it('responds to ping with pong and timestamp', () => {
      const response = gateway.handlePing();

      expect(response.event).toBe('pong');
      expect(response.timestamp).toBeDefined();
    });
  });
});
