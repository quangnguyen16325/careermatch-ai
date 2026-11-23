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
});
