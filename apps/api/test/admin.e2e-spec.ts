import {
  BadRequestException,
  ForbiddenException,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { SessionService } from '../src/auth/session.service.js';
import { AdminUsersController } from '../src/admin/admin-users.controller.js';
import { AdminReportsController } from '../src/admin/admin-reports.controller.js';
import { AdminDashboardController } from '../src/admin/admin-dashboard.controller.js';
import { AdminAuditLogsController } from '../src/admin/admin-audit-logs.controller.js';
import { ReportsController } from '../src/admin/reports.controller.js';
import { AdminService } from '../src/admin/admin.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { AccountStatus, UserRole } from '../src/generated/prisma/enums.js';
import { ReportTargetType } from '../src/admin/dto/create-report.dto.js';

describe('Admin Management & Platform Metrics E2E Contract (CM-094, CM-095)', () => {
  let app: INestApplication<App>;
  const me = vi.fn();

  const adminService = {
    getUsers: vi.fn(),
    getUserById: vi.fn(),
    updateUserStatus: vi.fn(),
    getReports: vi.fn(),
    getReportById: vi.fn(),
    updateReportStatus: vi.fn(),
    getAuditLogs: vi.fn(),
    getDashboardMetrics: vi.fn(),
    createReport: vi.fn(),
  };

  const notificationsService = {
    createNotification: vi.fn().mockResolvedValue({ id: 'notif-1' }),
  };

  const adminUser = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@careermatch.local',
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
    emailVerified: new Date(),
  };

  const studentUser = {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'student@example.com',
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
    emailVerified: new Date(),
  };

  const employerUser = {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'employer@company.com',
    role: UserRole.EMPLOYER,
    status: AccountStatus.ACTIVE,
    emailVerified: new Date(),
  };

  const targetUserId = '11111111-1111-4111-8111-111111111111';
  const jobId = '22222222-2222-4222-8222-222222222222';
  const reportId = '33333333-3333-4333-8333-333333333333';

  beforeEach(async () => {
    me.mockReset().mockImplementation(async (token: string) => {
      if (token === 'Bearer revoked') {
        throw new UnauthorizedException({ code: 'AUTHENTICATION_REQUIRED' });
      }
      if (token === 'Bearer suspended') {
        throw new ForbiddenException({ code: 'ACCOUNT_SUSPENDED' });
      }
      if (token === 'Bearer student') return studentUser;
      if (token === 'Bearer employer') return employerUser;
      if (token === 'Bearer admin') return adminUser;
      throw new UnauthorizedException({ code: 'AUTHENTICATION_REQUIRED' });
    });

    const module = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [
        AdminUsersController,
        AdminReportsController,
        AdminDashboardController,
        AdminAuditLogsController,
        ReportsController,
      ],
      providers: [
        { provide: AdminService, useValue: adminService },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    })
      .overrideProvider(SessionService)
      .useValue({ me })
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  describe('RBAC Guards on Admin Endpoints', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/users')
        .expect(401);

      expect(res.body.code).toBe('AUTHENTICATION_REQUIRED');
    });

    it('rejects STUDENT requests with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/users')
        .set('Authorization', 'Bearer student')
        .expect(403);
    });

    it('rejects EMPLOYER requests with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/dashboard/metrics')
        .set('Authorization', 'Bearer employer')
        .expect(403);
    });
  });

  describe('GET /api/v1/admin/users', () => {
    it('allows ADMIN to query paginated users with profiles', async () => {
      adminService.getUsers.mockResolvedValueOnce({
        items: [
          {
            id: targetUserId,
            email: 'target@example.com',
            role: UserRole.STUDENT,
            status: AccountStatus.ACTIVE,
            student: {
              fullName: 'Target Student',
              headline: 'CS Junior',
              location: 'Danang',
            },
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/users?page=1&limit=20&search=Target')
        .set('Authorization', 'Bearer admin')
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.items[0].student.fullName).toBe('Target Student');
      expect(adminService.getUsers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        search: 'Target',
      });
    });
  });

  describe('PATCH /api/v1/admin/users/:id/status', () => {
    it('allows ADMIN to suspend a user with a reason', async () => {
      adminService.updateUserStatus.mockResolvedValueOnce({
        id: targetUserId,
        status: AccountStatus.SUSPENDED,
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${targetUserId}/status`)
        .set('Authorization', 'Bearer admin')
        .send({ status: AccountStatus.SUSPENDED, reason: 'Spam activity' })
        .expect(200);

      expect(res.body.status).toBe(AccountStatus.SUSPENDED);
      expect(adminService.updateUserStatus).toHaveBeenCalledWith(
        adminUser.id,
        targetUserId,
        { status: AccountStatus.SUSPENDED, reason: 'Spam activity' },
      );
    });

    it('rejects unsupported status like PENDING_VERIFICATION with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${targetUserId}/status`)
        .set('Authorization', 'Bearer admin')
        .send({ status: AccountStatus.PENDING_VERIFICATION })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringContaining('status must be either ACTIVE or SUSPENDED')]),
      );
    });

    it('returns 400 when service throws CANNOT_SUSPEND_ADMIN', async () => {
      adminService.updateUserStatus.mockRejectedValueOnce(
        new BadRequestException({
          code: 'CANNOT_SUSPEND_ADMIN',
          message: 'Cannot suspend an administrator account',
        }),
      );

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${adminUser.id}/status`)
        .set('Authorization', 'Bearer admin')
        .send({ status: AccountStatus.SUSPENDED })
        .expect(400);

      expect(res.body.code).toBe('CANNOT_SUSPEND_ADMIN');
    });
  });

  describe('POST /api/v1/reports', () => {
    it('allows authenticated users to report a violation', async () => {
      adminService.createReport.mockResolvedValueOnce({
        id: reportId,
        reporterId: studentUser.id,
        targetType: ReportTargetType.JOB,
        targetId: jobId,
        reason: 'Misleading job salary',
        status: 'OPEN',
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', 'Bearer student')
        .send({
          targetType: ReportTargetType.JOB,
          targetId: jobId,
          reason: 'Misleading job salary',
        })
        .expect(201);

      expect(res.body.id).toBe(reportId);
      expect(adminService.createReport).toHaveBeenCalledWith(
        studentUser.id,
        expect.objectContaining({
          targetType: ReportTargetType.JOB,
          targetId: jobId,
        }),
      );
    });

    it('rejects invalid targetType with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', 'Bearer student')
        .send({
          targetType: 'INVALID_TARGET',
          targetId: jobId,
          reason: 'Test',
        })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringContaining('targetType must be one of: JOB, COMPANY, USER')]),
      );
    });

    it('returns 404 when reported target does not exist', async () => {
      adminService.createReport.mockRejectedValueOnce(
        new NotFoundException({
          code: 'JOB_NOT_FOUND',
          message: 'Reported job not found',
        }),
      );

      const res = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', 'Bearer student')
        .send({
          targetType: ReportTargetType.JOB,
          targetId: jobId,
          reason: 'Job disappeared',
        })
        .expect(404);

      expect(res.body.code).toBe('JOB_NOT_FOUND');
    });
  });

  describe('GET /api/v1/admin/dashboard/metrics', () => {
    it('allows ADMIN to fetch platform metrics', async () => {
      const mockMetrics = {
        users: { total: 100, active: 90, suspended: 5, pending: 5, students: 70, employers: 28, admins: 2 },
        companies: { total: 30, verified: 25, pending: 4, rejected: 1 },
        jobs: { total: 50, published: 40, pendingApproval: 8, rejected: 2 },
        applications: { total: 200, submitted: 50, reviewing: 60, shortlisted: 30, interview: 20, accepted: 25, rejected: 15 },
        reports: { total: 10, open: 4, reviewing: 3, resolved: 2, dismissed: 1 },
        recentActivities: [],
      };
      adminService.getDashboardMetrics.mockResolvedValueOnce(mockMetrics);

      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/dashboard/metrics')
        .set('Authorization', 'Bearer admin')
        .expect(200);

      expect(res.body.users.total).toBe(100);
      expect(res.body.jobs.published).toBe(40);
    });
  });

  describe('GET /api/v1/admin/audit-logs', () => {
    it('allows ADMIN to query platform audit trail', async () => {
      adminService.getAuditLogs.mockResolvedValueOnce({
        items: [
          {
            id: 'audit-1',
            action: 'USER_STATUS_UPDATED',
            entity: 'User',
            entityId: targetUserId,
            actor: { id: adminUser.id, email: adminUser.email, role: adminUser.role },
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/audit-logs?entity=User')
        .set('Authorization', 'Bearer admin')
        .expect(200);

      expect(res.body.items[0].action).toBe('USER_STATUS_UPDATED');
      expect(res.body.items[0].actor.email).toBe(adminUser.email);
    });
  });
});
