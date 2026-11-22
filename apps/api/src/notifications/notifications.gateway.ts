import {
  Logger,
  Injectable,
} from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SessionService } from '../auth/session.service.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly sessionService: SessionService) {}

  afterInit() {
    this.logger.log('NotificationsGateway initialized.');
  }

  async handleConnection(client: Socket) {
    try {
      const rawToken =
        client.handshake.auth?.token ??
        client.handshake.headers?.authorization ??
        client.handshake.query?.token;

      if (!rawToken || typeof rawToken !== 'string') {
        this.logger.debug(`Socket ${client.id} connection rejected: missing token.`);
        client.emit('error', {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication token required',
        });
        client.disconnect(true);
        return;
      }

      const token = rawToken.startsWith('Bearer ')
        ? rawToken
        : `Bearer ${rawToken}`;

      const user = (await this.sessionService.me(token)) as AuthenticatedUser;
      client.data.user = user;

      // Join user-specific rooms for targeted realtime delivery
      await client.join(`user:${user.id}`);
      await client.join(user.id);

      this.logger.debug(
        `Socket ${client.id} connected and authenticated as user ${user.id} (${user.role}).`,
      );

      client.emit('connected', {
        status: 'ok',
        userId: user.id,
      });
    } catch (err: unknown) {
      this.logger.debug(
        `Socket ${client.id} connection authentication failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      client.emit('error', {
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Invalid or expired token',
      });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const user = client.data?.user as AuthenticatedUser | undefined;
    if (user) {
      this.logger.debug(`Socket ${client.id} disconnected (user ${user.id}).`);
    } else {
      this.logger.debug(`Socket ${client.id} disconnected.`);
    }
  }

  /**
   * Dispatches a realtime notification event to all active sockets of a target user.
   */
  sendNotificationToUser(userId: string, notification: unknown): void {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('notification', notification);
    this.server.to(`user:${userId}`).emit('notification:new', notification);
  }

  /**
   * Dispatches an updated unread notification count to all active sockets of a target user.
   */
  emitUnreadCount(userId: string, unreadCount: number): void {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('notification:unread-count', { unreadCount });
  }

  /**
   * Dispatches a read status update event to all active sockets of a target user.
   */
  emitNotificationRead(
    userId: string,
    data: { id?: string; updatedCount?: number; unreadCount: number },
  ): void {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('notification:read', data);
  }

  @SubscribeMessage('ping')
  handlePing(): { event: string; timestamp: string } {
    return {
      event: 'pong',
      timestamp: new Date().toISOString(),
    };
  }
}
