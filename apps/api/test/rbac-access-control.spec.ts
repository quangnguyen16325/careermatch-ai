import { describe, it, expect } from 'vitest';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { RolesGuard } from '../src/common/guards/roles.guard.js';
import { UserRole } from '../src/generated/prisma/enums.js';

function createMockContext(user?: { id: string; role: UserRole }): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('RBAC Access Control & Cross-Role Boundaries [CM-030]', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  describe('Student Access Boundaries', () => {
    const studentContext = createMockContext({
      id: '00000000-0000-0000-0000-000000000001',
      role: UserRole.STUDENT,
    });

    it('permits Student to access endpoints designated for STUDENT role', () => {
      reflector.getAllAndOverride = () => [UserRole.STUDENT];
      expect(guard.canActivate(studentContext)).toBe(true);
    });

    it('strictly forbids Student from accessing Employer job management and candidate review endpoints', () => {
      reflector.getAllAndOverride = () => [UserRole.EMPLOYER];
      expect(() => guard.canActivate(studentContext)).toThrowError();
    });

    it('strictly forbids Student from accessing Admin moderation and audit log endpoints', () => {
      reflector.getAllAndOverride = () => [UserRole.ADMIN];
      expect(() => guard.canActivate(studentContext)).toThrowError();
    });

    it('permits Student when multiple roles including STUDENT are permitted', () => {
      reflector.getAllAndOverride = () => [UserRole.STUDENT, UserRole.EMPLOYER];
      expect(guard.canActivate(studentContext)).toBe(true);
    });
  });

  describe('Employer Access Boundaries', () => {
    const employerContext = createMockContext({
      id: '00000000-0000-0000-0000-000000000002',
      role: UserRole.EMPLOYER,
    });

    it('permits Employer to access employer-scoped recruitment operations', () => {
      reflector.getAllAndOverride = () => [UserRole.EMPLOYER];
      expect(guard.canActivate(employerContext)).toBe(true);
    });

    it('strictly forbids Employer from accessing Admin moderation and audit logs', () => {
      reflector.getAllAndOverride = () => [UserRole.ADMIN];
      expect(() => guard.canActivate(employerContext)).toThrowError();
    });

    it('strictly forbids Employer from accessing candidate-only endpoints', () => {
      reflector.getAllAndOverride = () => [UserRole.STUDENT];
      expect(() => guard.canActivate(employerContext)).toThrowError();
    });
  });

  describe('Admin Platform Governance Access', () => {
    const adminContext = createMockContext({
      id: '00000000-0000-0000-0000-000000000003',
      role: UserRole.ADMIN,
    });

    it('permits Admin to access administrative governance and audit endpoints', () => {
      reflector.getAllAndOverride = () => [UserRole.ADMIN];
      expect(guard.canActivate(adminContext)).toBe(true);
    });

    it('enforces default-deny when route metadata lacks explicit role policy', () => {
      reflector.getAllAndOverride = () => [];
      expect(() => guard.canActivate(adminContext)).toThrowError();

      reflector.getAllAndOverride = () => undefined;
      expect(() => guard.canActivate(adminContext)).toThrowError();
    });
  });

  describe('Unauthenticated and Edge Cases Handling', () => {
    it('throws UnauthorizedException when user context is undefined or missing', () => {
      const anonymousContext = createMockContext(undefined);
      reflector.getAllAndOverride = () => [UserRole.STUDENT];

      expect(() => guard.canActivate(anonymousContext)).toThrowError(
        expect.objectContaining({
          response: expect.objectContaining({ code: 'AUTHENTICATION_REQUIRED' }),
        }),
      );
    });

    it('throws ForbiddenException with exact error payload code FORBIDDEN on unauthorized role', () => {
      const studentContext = createMockContext({
        id: '00000000-0000-0000-0000-000000000001',
        role: UserRole.STUDENT,
      });
      reflector.getAllAndOverride = () => [UserRole.ADMIN];

      expect(() => guard.canActivate(studentContext)).toThrowError(
        expect.objectContaining({
          response: expect.objectContaining({ code: 'FORBIDDEN' }),
        }),
      );
    });

    it('verifies strict tripartite role exclusivity for single-role endpoints', () => {
      const roles = [UserRole.STUDENT, UserRole.EMPLOYER, UserRole.ADMIN];
      for (const targetRole of roles) {
        reflector.getAllAndOverride = () => [targetRole];
        for (const actorRole of roles) {
          const ctx = createMockContext({ id: 'any-uuid', role: actorRole });
          if (actorRole === targetRole) {
            expect(guard.canActivate(ctx)).toBe(true);
          } else {
            expect(() => guard.canActivate(ctx)).toThrowError();
          }
        }
      }
    });
  });
});
