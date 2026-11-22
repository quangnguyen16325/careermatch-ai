import { describe, expect, it, vi, beforeEach } from 'vitest';
import { RedisIoAdapter } from './redis-io.adapter.js';

vi.mock('redis', () => {
  const mockClient = {
    connect: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
    duplicate: vi.fn(),
    quit: vi.fn().mockResolvedValue(undefined),
    isOpen: true,
  };
  mockClient.duplicate.mockReturnValue(mockClient);

  return {
    createClient: vi.fn().mockReturnValue(mockClient),
  };
});

vi.mock('@socket.io/redis-adapter', () => ({
  createAdapter: vi.fn().mockReturnValue(() => ({})),
}));

describe('RedisIoAdapter', () => {
  let adapter: RedisIoAdapter;
  let mockConfigService: {
    get: ReturnType<typeof vi.fn>;
  };
  let mockApp: {
    get: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockConfigService = {
      get: vi.fn(),
    };

    mockApp = {
      get: vi.fn().mockReturnValue(mockConfigService),
    };

    adapter = new RedisIoAdapter(mockApp as any);
  });

  it('runs with in-memory adapter when REDIS_URL is not configured', async () => {
    mockConfigService.get.mockReturnValue(undefined);

    await adapter.connectToRedis();

    expect(mockConfigService.get).toHaveBeenCalledWith('REDIS_URL');
  });

  it('connects to Redis and creates adapter when REDIS_URL is set', async () => {
    mockConfigService.get.mockReturnValue('redis://localhost:6379');

    await adapter.connectToRedis();

    expect(mockConfigService.get).toHaveBeenCalledWith('REDIS_URL');
  });

  it('closes connections gracefully on close()', async () => {
    mockConfigService.get.mockReturnValue('redis://localhost:6379');
    await adapter.connectToRedis();

    await expect(adapter.close()).resolves.not.toThrow();
  });
});
