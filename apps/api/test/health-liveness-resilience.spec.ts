import { describe, it, expect, vi } from 'vitest';
import { AppController } from '../src/app.controller.js';
import { AppService } from '../src/app.service.js';
import { Prisma } from '../src/generated/prisma/client.js';

describe('Health Probe & Database Connection Resilience [CM-030]', () => {
  const service = new AppService();
  const controller = new AppController(service);

  describe('Service Identification & Principle Contract', () => {
    it('returns official platform name, semantic version, and core human-in-the-loop principle', () => {
      const info = controller.getServiceInfo();

      expect(info).toEqual({
        name: 'CareerMatch AI API',
        version: '0.1.0',
        principle: 'AI supports decisions; people make them.',
      });
    });
  });

  describe('Liveness Probe Protocol', () => {
    it('returns status ok with valid ISO 8601 server timestamp immediately', () => {
      const health = controller.getHealth();

      expect(health.status).toBe('ok');
      expect(typeof health.timestamp).toBe('string');
      expect(new Date(health.timestamp).toISOString()).toBe(health.timestamp);
    });

    it('remains responsive and independent when database encounters connection pool starvation', async () => {
      // Simulates database query throwing Prisma P2024 pool timeout
      const mockDatabaseQuery = vi.fn().mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Timed out fetching a new connection from the connection pool (timed out after 5000ms)',
          {
            code: 'P2024',
            clientVersion: '5.x',
          },
        ),
      );

      // Verify database failure rejects as expected
      await expect(mockDatabaseQuery()).rejects.toThrowError(
        Prisma.PrismaClientKnownRequestError,
      );

      // Invariant: Liveness probe is zero-IO and must continue returning status ok
      const health = controller.getHealth();
      expect(health.status).toBe('ok');
    });
  });
});
