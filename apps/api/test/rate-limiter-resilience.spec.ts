import { describe, it, expect, vi } from 'vitest';
import { HttpException, type ExecutionContext } from '@nestjs/common';
import {
  RegistrationGuard,
  RecoveryRateGuard,
  SessionRateGuard,
} from '../src/auth/registration.guard.js';

describe('Rate Limiter Resilience & Quota Exhaustion Invariants [CM-006, CM-030]', () => {
  const createMockContext = (ip: string = '127.0.0.1'): ExecutionContext => {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          socket: { remoteAddress: ip },
        }),
      }),
    } as unknown as ExecutionContext;
  };

  describe('RegistrationGuard Strict Burst Throttling', () => {
    it('permits exactly 10 registration requests and rejects the 11th with HTTP 429 RATE_LIMITED', () => {
      const guard = new RegistrationGuard();
      const context = createMockContext('10.0.0.1');

      // First 10 requests succeed
      for (let i = 1; i <= 10; i++) {
        expect(guard.canActivate(context)).toBe(true);
      }

      // 11th request throws 429
      expect(() => guard.canActivate(context)).toThrow(HttpException);

      try {
        guard.canActivate(context);
      } catch (err: any) {
        expect(err.getStatus()).toBe(429);
        const response = err.getResponse();
        expect(response.code).toBe('RATE_LIMITED');
        expect(typeof response.retryAfter).toBe('number');
        expect(response.retryAfter).toBeGreaterThan(0);
        expect(response.retryAfter).toBeLessThanOrEqual(60);
      }
    });

    it('isolates quotas across distinct client IP addresses', () => {
      const guard = new RegistrationGuard();
      const ipA = createMockContext('10.0.0.1');
      const ipB = createMockContext('10.0.0.2');

      // Exhaust IP A
      for (let i = 0; i < 10; i++) guard.canActivate(ipA);
      expect(() => guard.canActivate(ipA)).toThrow();

      // IP B remains unaffected and consumes its own quota independently
      for (let i = 0; i < 10; i++) {
        expect(guard.canActivate(ipB)).toBe(true);
      }
      expect(() => guard.canActivate(ipB)).toThrow();
    });
  });

  describe('RecoveryRateGuard Credential Defense', () => {
    it('restricts password recovery attempts to 10 requests per minute', () => {
      const recoveryGuard = new RecoveryRateGuard();
      const context = createMockContext('192.168.1.100');

      for (let i = 0; i < 10; i++) {
        expect(recoveryGuard.canActivate(context)).toBe(true);
      }

      expect(() => recoveryGuard.canActivate(context)).toThrow(HttpException);
    });
  });

  describe('Memory Saturation Protection Under IP Flood Attacks', () => {
    it('defends memory by rejecting unrecorded IPs when internal map hits capacity limit', () => {
      const guard = new RegistrationGuard();

      // Access private attempts map to simulate 10,000 tracked IP entries
      const attemptsMap = (guard as any).attempts as Map<string, { count: number; resetAt: number }>;
      const futureReset = Date.now() + 60000;

      for (let i = 0; i < 10000; i++) {
        attemptsMap.set(`ip-${i}`, { count: 1, resetAt: futureReset });
      }

      expect(attemptsMap.size).toBe(10000);

      // New untracked IP requests should trigger immediate rejection
      const newUntrackedContext = createMockContext('198.51.100.99');

      expect(() => guard.canActivate(newUntrackedContext)).toThrow(HttpException);

      try {
        guard.canActivate(newUntrackedContext);
      } catch (err: any) {
        expect(err.getStatus()).toBe(429);
        expect(err.getResponse()).toEqual({
          code: 'RATE_LIMITED',
          retryAfter: 60,
        });
      }
    });
  });

  describe('Sliding Window Expiration Recovery', () => {
    it('clears expired records on subsequent calls and allows new requests', () => {
      vi.useFakeTimers();
      try {
        const guard = new SessionRateGuard();
        const context = createMockContext('172.16.0.1');

        // Exhaust session limit (60)
        for (let i = 0; i < 60; i++) guard.canActivate(context);
        expect(() => guard.canActivate(context)).toThrow();

        // Advance clock past the 60-second window
        vi.advanceTimersByTime(60001);

        // Immediate next call successfully passes
        expect(guard.canActivate(context)).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
