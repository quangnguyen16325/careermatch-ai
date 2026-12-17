import type { INestApplicationContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server, type ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient, type RedisClientType } from 'redis';
export class RedisIoAdapter extends IoAdapter {
  private readonly log = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private pubClient?: RedisClientType;
  private subClient?: RedisClientType;
  private readonly config: ConfigService;
  constructor(app: INestApplicationContext) {
    super(app);
    this.config = app.get(ConfigService);
  }
  async connectToRedis(): Promise<void> {
    const url = this.config.get<string>('REDIS_URL');
    if (!url) return;
    try {
      this.pubClient = createClient({
        url,
        socket: { connectTimeout: 3000, reconnectStrategy: false },
      });
      this.subClient = this.pubClient.duplicate();
      this.pubClient.on('error', () =>
        this.log.warn('Redis publisher unavailable.'),
      );
      this.subClient.on('error', () =>
        this.log.warn('Redis subscriber unavailable.'),
      );
      await Promise.all([this.pubClient.connect(), this.subClient.connect()]);
      this.adapterConstructor = createAdapter(this.pubClient, this.subClient);
    } catch {
      this.pubClient?.destroy();
      this.subClient?.destroy();
      // Configured multi-instance delivery must fail explicitly, never silently
      // split into independent local rooms. Logs must not contain Redis credentials.
      throw new Error(
        'Configured realtime Redis connection failed. Check service availability.',
      );
    }
  }
  override createIOServer(port: number, options?: ServerOptions): Server {
    const origin = this.config.get<string>(
      'WEB_ORIGIN',
      'http://localhost:5173',
    );
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin, credentials: true },
      allowRequest: (req, done) => done(null, req.headers.origin === origin),
    } as ServerOptions) as Server;
    if (this.adapterConstructor) server.adapter(this.adapterConstructor);
    return server;
  }
  override async close(server?: Server): Promise<void> {
    if (server) await super.close(server);
    await Promise.allSettled([
      this.pubClient?.isOpen ? this.pubClient.quit() : undefined,
      this.subClient?.isOpen ? this.subClient.quit() : undefined,
    ]);
  }
}
