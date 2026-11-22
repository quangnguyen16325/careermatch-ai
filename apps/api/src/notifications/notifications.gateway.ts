import { Logger, Injectable } from '@nestjs/common';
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
    origin: false,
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
        client.handshake.auth?.token ?? client.handshake.headers?.authorization;

      if (!rawToken || typeof rawToken !== 'string') {
        this.logger.debug(
          `Socket ${client.id} connection rejected: missing token.`,
        );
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
      client.data.authorization = token;

      // Join user-specific rooms for targeted realtime delivery
      await client.join(`user:${user.id}`);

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

  async deliverCommitted(
    userId: string,
    event: string,
    payload: Record<string, unknown>,
    unreadCount: number,
  ): Promise<void> {
    if (!this.server) return;
    const sockets = await this.server.in(`user:${userId}`).fetchSockets();
    for (const socket of sockets) {
      try {
        const user = await this.sessionService.me(
          socket.data.authorization as string,
        );
        if (user.id !== userId) throw new Error('Session identity changed');
      } catch {
        socket.disconnect(true);
        continue;
      }
      if (event === 'created') {
        socket.emit('notification', payload);
        socket.emit('notification:new', payload);
      } else if (event === 'read')
        socket.emit('notification:read', { ...payload, unreadCount });
      else if (event === 'deleted')
        socket.emit('notification:deleted', payload);
      socket.emit('notification:unread-count', { unreadCount });
    }
  }

  @SubscribeMessage('ping')
  handlePing(): { event: string; timestamp: string } {
    return {
      event: 'pong',
      timestamp: new Date().toISOString(),
    };
  }
}
