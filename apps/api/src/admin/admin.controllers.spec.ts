import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminReportsController } from './admin-reports.controller.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminAuditLogsController } from './admin-audit-logs.controller.js';
import { ReportsController } from './reports.controller.js';
import { AdminService } from './admin.service.js';
import { AccountStatus, UserRole } from '../generated/prisma/enums.js';
import { ReportTargetType } from './dto/create-report.dto.js';

describe('Admin Controllers', () => {
  let adminService: {
    getUsers: ReturnType<typeof vi.fn>;
    getUserById: ReturnType<typeof vi.fn>;
    updateUserStatus: ReturnType<typeof vi.fn>;
    getReports: ReturnType<typeof vi.fn>;
    getReportById: ReturnType<typeof vi.fn>;
    updateReportStatus: ReturnType<typeof vi.fn>;
    getAuditLogs: ReturnType<typeof vi.fn>;
    getDashboardMetrics: ReturnType<typeof vi.fn>;
    createReport: ReturnType<typeof vi.fn>;
  };

  const mockAdmin = {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'admin@example.com',
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
  };

  const mockStudent = {
    id: '00000000-0000-0000-0000-000000000002',
    email: 'student@example.com',
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
  };

  const targetId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    adminService = {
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
  });

  describe('AdminUsersController', () => {
    let controller: AdminUsersController;

    beforeEach(() => {
      controller = new AdminUsersController(adminService as unknown as AdminService);
    });

    it('delegates getUsers to service', async () => {
      adminService.getUsers.mockResolvedValue({ items: [], total: 0 });
      const query = { page: 1, limit: 10 };

      const res = await controller.getUsers(query);

      expect(adminService.getUsers).toHaveBeenCalledWith(query);
      expect(res.total).toBe(0);
    });

    it('delegates getUserById to service', async () => {
      adminService.getUserById.mockResolvedValue({ id: targetId });

      const res = await controller.getUserById(targetId);

      expect(adminService.getUserById).toHaveBeenCalledWith(targetId);
      expect(res.id).toBe(targetId);
    });

    it('delegates updateUserStatus to service', async () => {
      adminService.updateUserStatus.mockResolvedValue({ id: targetId, status: AccountStatus.SUSPENDED });
      const dto = { status: AccountStatus.SUSPENDED, reason: 'Spam' };

      const res = await controller.updateUserStatus(mockAdmin, targetId, dto);

      expect(adminService.updateUserStatus).toHaveBeenCalledWith(mockAdmin.id, targetId, dto);
      expect(res.status).toBe(AccountStatus.SUSPENDED);
    });
  });

  describe('AdminReportsController', () => {
    let controller: AdminReportsController;

    beforeEach(() => {
      controller = new AdminReportsController(adminService as unknown as AdminService);
    });

    it('delegates getReports to service', async () => {
      adminService.getReports.mockResolvedValue({ items: [], total: 0 });
      const query = { page: 1, limit: 10 };

      const res = await controller.getReports(query);

      expect(adminService.getReports).toHaveBeenCalledWith(query);
      expect(res.total).toBe(0);
    });

    it('delegates getReportById to service', async () => {
      adminService.getReportById.mockResolvedValue({ id: targetId });

      const res = await controller.getReportById(targetId);

      expect(adminService.getReportById).toHaveBeenCalledWith(targetId);
      expect(res.id).toBe(targetId);
    });

    it('delegates updateReportStatus to service', async () => {
      adminService.updateReportStatus.mockResolvedValue({ id: targetId, status: 'RESOLVED' });
      const dto = { status: 'RESOLVED', resolutionNotes: 'Reviewed' };

      const res = await controller.updateReportStatus(mockAdmin, targetId, dto);

      expect(adminService.updateReportStatus).toHaveBeenCalledWith(mockAdmin.id, targetId, dto);
      expect(res.status).toBe('RESOLVED');
    });
  });

  describe('AdminDashboardController', () => {
    let controller: AdminDashboardController;

    beforeEach(() => {
      controller = new AdminDashboardController(adminService as unknown as AdminService);
    });

    it('delegates getMetrics to service', async () => {
      adminService.getDashboardMetrics.mockResolvedValue({ users: { total: 10 } });

      const res = await controller.getMetrics();

      expect(adminService.getDashboardMetrics).toHaveBeenCalled();
      expect(res.users.total).toBe(10);
    });

    it('delegates getSummary to service', async () => {
      adminService.getDashboardMetrics.mockResolvedValue({ users: { total: 10 } });

      const res = await controller.getSummary();

      expect(adminService.getDashboardMetrics).toHaveBeenCalled();
      expect(res.users.total).toBe(10);
    });
  });

  describe('AdminAuditLogsController', () => {
    let controller: AdminAuditLogsController;

    beforeEach(() => {
      controller = new AdminAuditLogsController(adminService as unknown as AdminService);
    });

    it('delegates getAuditLogs to service', async () => {
      adminService.getAuditLogs.mockResolvedValue({ items: [], total: 0 });
      const query = { action: 'USER_STATUS_UPDATED' };

      const res = await controller.getAuditLogs(query);

      expect(adminService.getAuditLogs).toHaveBeenCalledWith(query);
      expect(res.total).toBe(0);
    });
  });

  describe('ReportsController', () => {
    let controller: ReportsController;

    beforeEach(() => {
      controller = new ReportsController(adminService as unknown as AdminService);
    });

    it('delegates createReport to service with authenticated user', async () => {
      adminService.createReport.mockResolvedValue({ id: targetId, status: 'OPEN' });
      const dto = { targetType: ReportTargetType.JOB, targetId, reason: 'Fraudulent listing' };

      const res = await controller.createReport(mockStudent, dto);

      expect(adminService.createReport).toHaveBeenCalledWith(mockStudent.id, dto);
      expect(res.status).toBe('OPEN');
    });
  });
});
