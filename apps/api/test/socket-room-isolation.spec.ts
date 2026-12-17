import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotificationsGateway } from '../src/notifications/notifications.gateway.js';
import { SessionService } from '../src/auth/session.service.js';
import { UserRole } from '../src/generated/prisma/enums.js';

describe('Realtime Socket Room Isolation & Cross-Tenant Security [CM-028, CM-030]', () => {
  let gateway: NotificationsGateway;
  let mockSessionService: {
    me: ReturnType<typeof vi.fn>;
  };

  const userA = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'student.a@example.com',
    role: UserRole.STUDENT,
  };

  const userB = {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'employer.b@example.com',
    role: UserRole.EMPLOYER,
  };

  beforeEach(() => {
    mockSessionService = {
      me: vi.fn(),
    };
    gateway = new NotificationsGateway(
      mockSessionService as unknown as SessionService,
    );
  });

  describe('Multi-Tenant Connection Partitioning', () => {
    it('isolates user connections strictly into user-specific rooms and never joins arbitrary or cross-tenant rooms', async () => {
      const socketA: any = {
        id: 'socket-tenant-a',
        handshake: {
          auth: { token: 'token-user-a' },
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      const socketB: any = {
        id: 'socket-tenant-b',
        handshake: {
          auth: { token: 'token-user-b' },
        },
        data: {},
        join: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      mockSessionService.me
        .mockResolvedValueOnce(userA)
        .mockResolvedValueOnce(userB);

      await gateway.handleConnection(socketA);
      await gateway.handleConnection(socketB);

      // Verify User A joined ONLY their own room
      expect(socketA.join).toHaveBeenCalledTimes(1);
      expect(socketA.join).toHaveBeenCalledWith(`user:${userA.id}`);
      expect(socketA.join).not.toHaveBeenCalledWith(`user:${userB.id}`);

      // Verify User B joined ONLY their own room
      expect(socketB.join).toHaveBeenCalledTimes(1);
      expect(socketB.join).toHaveBeenCalledWith(`user:${userB.id}`);
      expect(socketB.join).not.toHaveBeenCalledWith(`user:${userA.id}`);
    });
  });

  describe('Cross-Tenant Delivery Prevention in deliverCommitted', () => {
    it('dispatches notifications exclusively to the intended user sockets and rejects revoked sessions', async () => {
      const socketValidA: any = {
        id: 'sock-a1',
        data: { authorization: 'Bearer valid-token-a' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      const socketRevokedA: any = {
        id: 'sock-a2',
        data: { authorization: 'Bearer revoked-token-a' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      const socketTenantB: any = {
        id: 'sock-b1',
        data: { authorization: 'Bearer token-b' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      // Mock server.in() room querying
      const mockServer = {
        in: vi.fn().mockImplementation((room: string) => {
          if (room === `user:${userA.id}`) {
            return {
              fetchSockets: vi.fn().mockResolvedValue([socketValidA, socketRevokedA]),
            };
          }
          if (room === `user:${userB.id}`) {
            return {
              fetchSockets: vi.fn().mockResolvedValue([socketTenantB]),
            };
          }
          return { fetchSockets: vi.fn().mockResolvedValue([]) };
        }),
      };
      gateway.server = mockServer as any;

      // Mock SessionService.me behavior:
      // Valid A returns userA, revoked token throws error
      mockSessionService.me.mockImplementation(async (token: string) => {
        if (token === 'Bearer valid-token-a') return userA;
        if (token === 'Bearer revoked-token-a') throw new Error('Session revoked');
        if (token === 'Bearer token-b') return userB;
        throw new Error('Unknown token');
      });

      const notificationPayload = {
        id: 'notif-100',
        title: 'Interview Scheduled',
        content: 'Your interview has been scheduled for tomorrow.',
      };

      // Deliver to User A
      await gateway.deliverCommitted(userA.id, 'created', notificationPayload, 3);

      // Verify room targeted
      expect(mockServer.in).toHaveBeenCalledWith(`user:${userA.id}`);

      // Verify valid socket received notification payloads
      expect(socketValidA.emit).toHaveBeenCalledWith('notification', notificationPayload);
      expect(socketValidA.emit).toHaveBeenCalledWith('notification:new', notificationPayload);
      expect(socketValidA.emit).toHaveBeenCalledWith('notification:unread-count', { unreadCount: 3 });
      expect(socketValidA.disconnect).not.toHaveBeenCalled();

      // Verify revoked socket was disconnected without receiving any notification payload
      expect(socketRevokedA.disconnect).toHaveBeenCalledWith(true);
      expect(socketRevokedA.emit).not.toHaveBeenCalled();

      // Verify Tenant B socket received absolutely NOTHING
      expect(socketTenantB.emit).not.toHaveBeenCalled();
    });

    it('terminates socket immediately if session identity shifts mid-connection', async () => {
      const maliciousSocket: any = {
        id: 'sock-tampered',
        data: { authorization: 'Bearer impersonator-token' },
        emit: vi.fn(),
        disconnect: vi.fn(),
      };

      const mockServer = {
        in: vi.fn().mockReturnValue({
          fetchSockets: vi.fn().mockResolvedValue([maliciousSocket]),
        }),
      };
      gateway.server = mockServer as any;

      // Token returns User B when room targeted is User A
      mockSessionService.me.mockResolvedValue(userB);

      await gateway.deliverCommitted(userA.id, 'created', { test: true }, 1);

      // Tampered socket must be disconnected
      expect(maliciousSocket.disconnect).toHaveBeenCalledWith(true);
      expect(maliciousSocket.emit).not.toHaveBeenCalled();
    });
  });

  describe('Heartbeat Protocol Validation', () => {
    it('returns ISO 8601 pong response when pinged', () => {
      const response = gateway.handlePing();

      expect(response.event).toBe('pong');
      expect(new Date(response.timestamp).toISOString()).toBe(response.timestamp);
    });
  });
});
