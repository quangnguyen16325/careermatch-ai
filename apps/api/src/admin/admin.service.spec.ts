import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { DatabaseService } from '../database/database.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AccountStatus, UserRole } from '../generated/prisma/enums.js';
import { ReportTargetType } from './dto/create-report.dto.js';

describe('AdminService', () => {
  let service: AdminService;
  let mockDb: {
    client: {
      user: {
        findMany: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      authSession: {
        updateMany: ReturnType<typeof vi.fn>;
      };
      job: {
        findUnique: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
      company: {
        findUnique: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
      application: {
        count: ReturnType<typeof vi.fn>;
      };
      report: {
        create: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
      auditLog: {
        create: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
      $transaction: ReturnType<typeof vi.fn>;
    };
  };
  let mockNotificationsService: {
    createNotification: ReturnType<typeof vi.fn>;
  };

  const adminId = '00000000-0000-0000-0000-000000000001';
  const targetUserId = '00000000-0000-0000-0000-000000000002';
  const jobId = '11111111-1111-1111-1111-111111111111';
  const reportId = '22222222-2222-2222-2222-222222222222';

  beforeEach(() => {
    mockDb = {
      client: {
        user: {
          findMany: vi.fn(),
          findUnique: vi.fn(),
          count: vi.fn(),
          update: vi.fn(),
        },
        authSession: {
          updateMany: vi.fn(),
        },
        job: {
          findUnique: vi.fn(),
          count: vi.fn(),
        },
        company: {
          findUnique: vi.fn(),
          count: vi.fn(),
        },
        application: {
          count: vi.fn(),
        },
        report: {
          create: vi.fn(),
          findMany: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
          count: vi.fn(),
        },
        auditLog: {
          create: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
        },
        $transaction: vi.fn().mockImplementation(async (callback) => {
          return callback(mockDb.client);
        }),
      },
    };

    mockNotificationsService = {
      createNotification: vi.fn().mockResolvedValue({ id: 'notif-1' }),
    };

    service = new AdminService(
      mockDb as unknown as DatabaseService,
      mockNotificationsService as unknown as NotificationsService,
    );
  });

  describe('getUsers', () => {
    it('returns paginated users with filters and search query', async () => {
      const mockUsers = [
        {
          id: targetUserId,
          email: 'student@example.com',
          role: UserRole.STUDENT,
          status: AccountStatus.ACTIVE,
        },
      ];
      mockDb.client.user.findMany.mockResolvedValue(mockUsers);
      mockDb.client.user.count.mockResolvedValue(1);

      const result = await service.getUsers({
        page: 1,
        limit: 10,
        role: UserRole.STUDENT,
        status: AccountStatus.ACTIVE,
        search: 'student',
      });

      expect(mockDb.client.user.findMany).toHaveBeenCalledWith({
        where: {
          role: UserRole.STUDENT,
          status: AccountStatus.ACTIVE,
          OR: [
            { email: { contains: 'student', mode: 'insensitive' } },
            { student: { fullName: { contains: 'student', mode: 'insensitive' } } },
            { employer: { fullName: { contains: 'student', mode: 'insensitive' } } },
            { employer: { company: { name: { contains: 'student', mode: 'insensitive' } } } },
          ],
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
          student: {
            select: { fullName: true, headline: true, location: true },
          },
          employer: {
            select: {
              fullName: true,
              position: true,
              company: {
                select: {
                  id: true,
                  name: true,
                  website: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
      expect(result.total).toBe(1);
    });
  });

  describe('getUserById', () => {
    it('returns user details when found', async () => {
      const mockUser = { id: targetUserId, email: 'test@example.com' };
      mockDb.client.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.getUserById(targetUserId);

      expect(result).toEqual(mockUser);
    });

    it('throws NotFoundException when user not found', async () => {
      mockDb.client.user.findUnique.mockResolvedValue(null);

      await expect(service.getUserById(targetUserId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateUserStatus', () => {
    it('successfully updates user status to SUSPENDED, revokes sessions, logs audit, and notifies', async () => {
      const mockUser = {
        id: targetUserId,
        email: 'user@example.com',
        role: UserRole.STUDENT,
        status: AccountStatus.ACTIVE,
      };
      mockDb.client.user.findUnique.mockResolvedValue(mockUser);
      mockDb.client.user.update.mockResolvedValue({
        ...mockUser,
        status: AccountStatus.SUSPENDED,
      });

      const result = await service.updateUserStatus(adminId, targetUserId, {
        status: AccountStatus.SUSPENDED,
        reason: 'Terms violation',
      });

      expect(mockDb.client.user.update).toHaveBeenCalledWith({
        where: { id: targetUserId },
        data: { status: AccountStatus.SUSPENDED },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          updatedAt: true,
        },
      });
      expect(mockDb.client.authSession.updateMany).toHaveBeenCalledWith({
        where: { userId: targetUserId, revokedAt: null },
        data: {
          revokedAt: expect.any(Date),
          revocationReason: 'Terms violation',
        },
      });
      expect(mockDb.client.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: adminId,
          action: 'USER_STATUS_UPDATED',
          entity: 'User',
          entityId: targetUserId,
          metadata: {
            previousStatus: AccountStatus.ACTIVE,
            newStatus: AccountStatus.SUSPENDED,
            reason: 'Terms violation',
          },
        },
      });
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
      expect(result.status).toBe(AccountStatus.SUSPENDED);
    });

    it('throws BadRequestException when trying to suspend an admin account', async () => {
      const mockAdmin = {
        id: targetUserId,
        email: 'admin2@example.com',
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
      };
      mockDb.client.user.findUnique.mockResolvedValue(mockAdmin);

      await expect(
        service.updateUserStatus(adminId, targetUserId, {
          status: AccountStatus.SUSPENDED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when admin attempts to suspend themselves', async () => {
      const mockAdmin = {
        id: adminId,
        email: 'admin@example.com',
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
      };
      mockDb.client.user.findUnique.mockResolvedValue(mockAdmin);

      await expect(
        service.updateUserStatus(adminId, adminId, {
          status: AccountStatus.SUSPENDED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when unsupported moderation status is passed', async () => {
      await expect(
        service.updateUserStatus(adminId, targetUserId, {
          status: AccountStatus.PENDING_VERIFICATION,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when user not found', async () => {
      mockDb.client.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateUserStatus(adminId, targetUserId, {
          status: AccountStatus.ACTIVE,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createReport', () => {
    it('creates report against a job and records audit log', async () => {
      mockDb.client.job.findUnique.mockResolvedValue({ id: jobId });
      const mockCreated = {
        id: reportId,
        reporterId: adminId,
        targetType: 'JOB',
        targetId: jobId,
        reason: 'Spam job',
        status: 'OPEN',
      };
      mockDb.client.report.create.mockResolvedValue(mockCreated);

      const result = await service.createReport(adminId, {
        targetType: ReportTargetType.JOB,
        targetId: jobId,
        reason: 'Spam job',
      });

      expect(mockDb.client.report.create).toHaveBeenCalledWith({
        data: {
          reporterId: adminId,
          targetType: 'JOB',
          targetId: jobId,
          reason: 'Spam job',
          status: 'OPEN',
        },
      });
      expect(mockDb.client.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: adminId,
          action: 'REPORT_CREATED',
          entity: 'Report',
          entityId: reportId,
          metadata: {
            targetType: 'JOB',
            targetId: jobId,
            reason: 'Spam job',
            details: null,
          },
        },
      });
      expect(result).toEqual(mockCreated);
    });

    it('throws NotFoundException if reported job does not exist', async () => {
      mockDb.client.job.findUnique.mockResolvedValue(null);

      await expect(
        service.createReport(adminId, {
          targetType: ReportTargetType.JOB,
          targetId: jobId,
          reason: 'Spam job',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException if reported user does not exist', async () => {
      mockDb.client.user.findUnique.mockResolvedValue(null);

      await expect(
        service.createReport(adminId, {
          targetType: ReportTargetType.USER,
          targetId: targetUserId,
          reason: 'Harassment',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('creates report against a company and checks existence', async () => {
      const companyId = '33333333-3333-3333-3333-333333333333';
      mockDb.client.company.findUnique.mockResolvedValue({ id: companyId });
      const mockCreated = {
        id: reportId,
        reporterId: adminId,
        targetType: ReportTargetType.COMPANY,
        targetId: companyId,
        reason: 'Fraudulent company',
        status: 'OPEN',
      };
      mockDb.client.report.create.mockResolvedValue(mockCreated);

      const result = await service.createReport(adminId, {
        targetType: ReportTargetType.COMPANY,
        targetId: companyId,
        reason: 'Fraudulent company',
      });

      expect(mockDb.client.company.findUnique).toHaveBeenCalledWith({ where: { id: companyId } });
      expect(result).toEqual(mockCreated);
    });

    it('throws NotFoundException if reported company does not exist', async () => {
      const companyId = '33333333-3333-3333-3333-333333333333';
      mockDb.client.company.findUnique.mockResolvedValue(null);

      await expect(
        service.createReport(adminId, {
          targetType: ReportTargetType.COMPANY,
          targetId: companyId,
          reason: 'Fraudulent company',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if targetType is invalid', async () => {
      await expect(
        service.createReport(adminId, {
          targetType: 'INVALID_TYPE' as any,
          targetId: jobId,
          reason: 'Spam',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getReports & getReportById', () => {
    it('returns paginated reports', async () => {
      mockDb.client.report.findMany.mockResolvedValue([{ id: reportId }]);
      mockDb.client.report.count.mockResolvedValue(1);

      const result = await service.getReports({ status: 'OPEN', targetType: 'JOB' });

      expect(mockDb.client.report.findMany).toHaveBeenCalledWith({
        where: { status: 'OPEN', targetType: 'JOB' },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(result.total).toBe(1);
    });

    it('returns report by ID when found', async () => {
      mockDb.client.report.findUnique.mockResolvedValue({ id: reportId });

      const result = await service.getReportById(reportId);

      expect(result.id).toBe(reportId);
    });

    it('throws NotFoundException when report not found', async () => {
      mockDb.client.report.findUnique.mockResolvedValue(null);

      await expect(service.getReportById(reportId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateReportStatus', () => {
    it('updates report status to RESOLVED, sets resolvedAt, and records audit log', async () => {
      const mockReport = { id: reportId, status: 'OPEN' };
      mockDb.client.report.findUnique.mockResolvedValue(mockReport);
      mockDb.client.report.update.mockResolvedValue({
        id: reportId,
        status: 'RESOLVED',
        resolvedAt: new Date(),
      });

      const result = await service.updateReportStatus(adminId, reportId, {
        status: 'RESOLVED',
        resolutionNotes: 'Post moderated and taken down',
      });

      expect(mockDb.client.report.update).toHaveBeenCalledWith({
        where: { id: reportId },
        data: {
          status: 'RESOLVED',
          resolvedAt: expect.any(Date),
        },
      });
      expect(mockDb.client.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: adminId,
          action: 'REPORT_STATUS_UPDATED',
          entity: 'Report',
          entityId: reportId,
          metadata: {
            previousStatus: 'OPEN',
            newStatus: 'RESOLVED',
            resolutionNotes: 'Post moderated and taken down',
          },
        },
      });
      expect(result.status).toBe('RESOLVED');
    });
  });

  describe('getAuditLogs', () => {
    it('returns paginated audit logs with actor relation', async () => {
      mockDb.client.auditLog.findMany.mockResolvedValue([{ id: 'audit-1' }]);
      mockDb.client.auditLog.count.mockResolvedValue(1);

      const result = await service.getAuditLogs({
        action: 'USER_STATUS_UPDATED',
        entity: 'User',
      });

      expect(mockDb.client.auditLog.findMany).toHaveBeenCalledWith({
        where: { action: 'USER_STATUS_UPDATED', entity: 'User' },
        include: { actor: { select: { id: true, email: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(result.total).toBe(1);
    });
  });

  describe('getDashboardMetrics (CM-095)', () => {
    it('returns comprehensive platform dashboard metrics', async () => {
      // Mock counts for users, companies, jobs, applications, reports
      mockDb.client.user.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(90)  // active
        .mockResolvedValueOnce(5)   // suspended
        .mockResolvedValueOnce(5)   // pending
        .mockResolvedValueOnce(70)  // student
        .mockResolvedValueOnce(25)  // employer
        .mockResolvedValueOnce(5);  // admin

      mockDb.client.company.count
        .mockResolvedValueOnce(25) // total
        .mockResolvedValueOnce(20) // verified
        .mockResolvedValueOnce(4)  // pending
        .mockResolvedValueOnce(1); // rejected

      mockDb.client.job.count
        .mockResolvedValueOnce(40) // total
        .mockResolvedValueOnce(35) // published
        .mockResolvedValueOnce(3)  // pending
        .mockResolvedValueOnce(2); // rejected

      mockDb.client.application.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(20) // submitted
        .mockResolvedValueOnce(10) // reviewing
        .mockResolvedValueOnce(10) // shortlisted
        .mockResolvedValueOnce(5)  // interview
        .mockResolvedValueOnce(3)  // accepted
        .mockResolvedValueOnce(2); // rejected

      mockDb.client.report.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(5)  // open
        .mockResolvedValueOnce(2)  // reviewing
        .mockResolvedValueOnce(2)  // resolved
        .mockResolvedValueOnce(1); // dismissed

      mockDb.client.auditLog.findMany.mockResolvedValue([
        { id: 'act-1', action: 'USER_STATUS_UPDATED' },
      ]);

      const metrics = await service.getDashboardMetrics();

      expect(metrics.users.total).toBe(100);
      expect(metrics.users.active).toBe(90);
      expect(metrics.users.byRole.STUDENT).toBe(70);
      expect(metrics.companies.total).toBe(25);
      expect(metrics.companies.verified).toBe(20);
      expect(metrics.jobs.total).toBe(40);
      expect(metrics.jobs.published).toBe(35);
      expect(metrics.applications.total).toBe(50);
      expect(metrics.reports.total).toBe(10);
      expect(metrics.recentActivities.length).toBe(1);
    });
  });
});
