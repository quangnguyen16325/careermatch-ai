import { INestApplicationContext, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient, type RedisClientType } from 'redis';

export class RedisIoAdapter extends IoAdapter {
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private readonly appContext: INestApplicationContext;
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private pubClient?: RedisClientType;
  private subClient?: RedisClientType;

  constructor(app: INestApplicationContext) {
    super(app);
    this.appContext = app;
  }

  /**
   * Initializes Redis clients and sets up the Socket.IO Redis adapter if REDIS_URL is configured.
   * If REDIS_URL is not set or connection fails, falls back gracefully to the default in-memory adapter.
   */
  async connectToRedis(): Promise<void> {
    const configService = this.appContext.get(ConfigService);
    const redisUrl = configService?.get<string>('REDIS_URL');

    if (!redisUrl) {
      this.redisLogger.log(
        'REDIS_URL not configured. Socket.IO running with default in-memory adapter.',
      );
      return;
    }

    try {
      this.pubClient = createClient({ url: redisUrl });
      this.subClient = this.pubClient.duplicate();

      this.pubClient.on('error', (err: unknown) => {
        this.redisLogger.error('Redis Publisher Client error:', err);
      });

      this.subClient.on('error', (err: unknown) => {
        this.redisLogger.error('Redis Subscriber Client error:', err);
      });

      await Promise.all([this.pubClient.connect(), this.subClient.connect()]);

      this.adapterConstructor = createAdapter(this.pubClient, this.subClient);
      this.redisLogger.log('Socket.IO Redis adapter successfully connected and mounted.');
    } catch (err: unknown) {
      this.redisLogger.warn(
        `Failed to connect to Redis at ${redisUrl}. Falling back to default in-memory adapter: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  override createIOServer(port: number, options?: ServerOptions): any {
    const server = super.createIOServer(port, options);
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }

  async close(): Promise<void> {
    try {
      if (this.pubClient?.isOpen) {
        await this.pubClient.quit();
      }
      if (this.subClient?.isOpen) {
        await this.subClient.quit();
      }
    } catch (err) {
      this.redisLogger.error('Error closing Redis connections:', err);
    }
  }
}
