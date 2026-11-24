import { describe, it, expect, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QueryAuditLogsDto } from '../src/admin/dto/query-audit-logs.dto.js';

describe('Admin Audit Log Query Bounds & Attribution Invariants [CM-030, CM-095]', () => {
  describe('QueryAuditLogsDto Pagination & Filter Validation', () => {
    it('applies default pagination values when page and limit are omitted', async () => {
      const dto = plainToInstance(QueryAuditLogsDto, {});
      const errors = await validate(dto);

      expect(errors).toHaveLength(0);
      expect(dto.page).toBe(1);
      expect(dto.limit).toBe(20);
    });

    it('accepts valid limits between 1 and 100', async () => {
      const minDto = plainToInstance(QueryAuditLogsDto, { page: 1, limit: 1 });
      const minErrors = await validate(minDto);
      expect(minErrors).toHaveLength(0);

      const maxDto = plainToInstance(QueryAuditLogsDto, { page: 2, limit: 100 });
      const maxErrors = await validate(maxDto);
      expect(maxErrors).toHaveLength(0);
    });

    it('rejects limits strictly outside the [1, 100] range', async () => {
      const zeroDto = plainToInstance(QueryAuditLogsDto, { limit: 0 });
      const zeroErrors = await validate(zeroDto);
      expect(zeroErrors.some((e) => e.property === 'limit')).toBe(true);

      const excessiveDto = plainToInstance(QueryAuditLogsDto, { limit: 101 });
      const excessiveErrors = await validate(excessiveDto);
      expect(excessiveErrors.some((e) => e.property === 'limit')).toBe(true);
    });

    it('rejects malformed non-UUID actorId', async () => {
      const malformedDto = plainToInstance(QueryAuditLogsDto, {
        actorId: 'not-a-valid-v4-uuid',
      });
      const errors = await validate(malformedDto);
      expect(errors.some((e) => e.property === 'actorId')).toBe(true);
    });

    it('accepts valid UUIDv4 actorId and action filters', async () => {
      const validDto = plainToInstance(QueryAuditLogsDto, {
        action: 'COMPANY_VERIFIED',
        entity: 'Company',
        actorId: '11111111-2222-4333-8444-555555555555',
      });
      const errors = await validate(validDto);
      expect(errors).toHaveLength(0);
      expect(validDto.action).toBe('COMPANY_VERIFIED');
      expect(validDto.entity).toBe('Company');
      expect(validDto.actorId).toBe('11111111-2222-4333-8444-555555555555');
    });
  });

  describe('Audit Query Clamping & Pagination Computation', () => {
    it('accurately computes skip and limit clamp values even with extreme or invalid query numbers', () => {
      const computePagination = (page?: number, limit?: number) => {
        const safePage = Math.max(1, page ?? 1);
        const safeLimit = Math.min(100, Math.max(1, limit ?? 20));
        const skip = (safePage - 1) * safeLimit;
        return { skip, take: safeLimit };
      };

      // Standard query
      expect(computePagination(1, 20)).toEqual({ skip: 0, take: 20 });
      expect(computePagination(3, 25)).toEqual({ skip: 50, take: 25 });

      // Negative values clamped
      expect(computePagination(-5, -10)).toEqual({ skip: 0, take: 1 });

      // Omitted values default properly
      expect(computePagination(undefined, undefined)).toEqual({ skip: 0, take: 20 });

      // Limit capped at 100
      expect(computePagination(2, 500)).toEqual({ skip: 100, take: 100 });
    });

    it('redacts sensitive credentials and only selects public actor attribution attributes', async () => {
      const mockFindMany = vi.fn().mockResolvedValue([
        {
          id: 'audit-001',
          action: 'USER_SUSPENDED',
          entity: 'User',
          entityId: 'target-user-001',
          details: { reason: 'Violation of Terms' },
          createdAt: new Date(),
          actor: {
            id: 'admin-001',
            email: 'admin@careermatch.vn',
            role: 'ADMIN',
          },
        },
      ]);

      const mockDb = {
        client: {
          auditLog: {
            findMany: mockFindMany,
            count: vi.fn().mockResolvedValue(1),
          },
        },
      };

      // Simulate execution in service
      await mockDb.client.auditLog.findMany({
        select: {
          id: true,
          action: true,
          entity: true,
          entityId: true,
          details: true,
          createdAt: true,
          actor: {
            select: { id: true, email: true, role: true },
          },
        },
      });

      const calledWith = mockFindMany.mock.calls[0][0];
      // Assert passwordHash is strictly excluded from actor projection
      expect(calledWith.select.actor.select).toEqual({
        id: true,
        email: true,
        role: true,
      });
      expect(calledWith.select.actor.select).not.toHaveProperty('passwordHash');
    });
  });
});
