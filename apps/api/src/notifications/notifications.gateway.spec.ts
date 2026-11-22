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

      mockSessionService.me.mockResolvedValue({
        id: userId,
        role: UserRole.EMPLOYER,
      });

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

  describe('committed private delivery', () => {
    it('reauthorizes each socket and disconnects revoked sessions before sending payloads', async () => {
      const good = {
        data: { authorization: 'Bearer good' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };
      const revoked = {
        data: { authorization: 'Bearer revoked' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };
      gateway.server = {
        in: vi
          .fn()
          .mockReturnValue({
            fetchSockets: vi.fn().mockResolvedValue([good, revoked]),
          }),
      } as any;
      mockSessionService.me.mockImplementation((token: string) =>
        token === 'Bearer good'
          ? Promise.resolve({ id: userId })
          : Promise.reject(new Error('Revoked')),
      );
      await gateway.deliverCommitted(userId, 'created', { id: 'event' }, 2);
      expect(good.emit).toHaveBeenCalledWith('notification:new', {
        id: 'event',
      });
      expect(revoked.emit).not.toHaveBeenCalled();
      expect(revoked.disconnect).toHaveBeenCalledWith(true);
    });
    it('rejects URL query tokens instead of exposing credentials in logs and proxies', async () => {
      const socket = {
        id: 'query',
        handshake: { auth: {}, headers: {}, query: { token: 'secret' } },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };
      await gateway.handleConnection(socket as any);
      expect(socket.disconnect).toHaveBeenCalledWith(true);
      expect(mockSessionService.me).not.toHaveBeenCalled();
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
