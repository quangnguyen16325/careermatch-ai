import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AccountStatus, NotificationType, UserRole } from '../generated/prisma/enums.js';
import { QueryAdminUsersDto } from './dto/query-admin-users.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { CreateReportDto, ReportTargetType } from './dto/create-report.dto.js';
import { QueryAdminReportsDto } from './dto/query-admin-reports.dto.js';
import { UpdateReportStatusDto } from './dto/update-report-status.dto.js';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  /**
   * Retrieves paginated users for admin management.
   */
  async getUsers(query: QueryAdminUsersDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {};

    if (query.role) {
      where.role = query.role;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      const search = query.search.trim();
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { student: { fullName: { contains: search, mode: 'insensitive' } } },
        { employer: { fullName: { contains: search, mode: 'insensitive' } } },
        { employer: { company: { name: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [rawUsers, total] = await Promise.all([
      this.db.client.user.findMany({
        where,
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
        skip,
        take: limit,
      }),
      this.db.client.user.count({ where }),
    ]);

    return {
      items: rawUsers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Retrieves user details including profile and recent audit logs.
   */
  async getUserById(id: string) {
    const user = await this.db.client.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        student: true,
        employer: true,
        auditLogs: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    return user;
  }

  /**
   * Updates user status (e.g. SUSPENDED or ACTIVE), invalidates sessions if suspended,
   * logs audit trail, and sends notification.
   */
  async updateUserStatus(adminId: string, userId: string, dto: UpdateUserStatusDto) {
    if (
      dto.status !== AccountStatus.ACTIVE &&
      dto.status !== AccountStatus.SUSPENDED
    ) {
      throw new BadRequestException({
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Only ACTIVE and SUSPENDED are supported moderation states',
      });
    }

    const user = await this.db.client.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Protect administrator accounts against any status transition away from ACTIVE
    if (user.role === UserRole.ADMIN && dto.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'CANNOT_SUSPEND_ADMIN',
        message: 'Cannot suspend or deactivate an administrator account',
      });
    }

    // Prevent administrators from deactivating their own account
    if (adminId === userId && dto.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'CANNOT_MODIFY_SELF_STATUS',
        message: 'Cannot deactivate your own administrator account',
      });
    }

    return this.db.client.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { status: dto.status },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          updatedAt: true,
        },
      });

      // If suspended, immediately revoke active auth sessions
      if (dto.status === AccountStatus.SUSPENDED) {
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: {
            revokedAt: new Date(),
            revocationReason: dto.reason ?? 'ACCOUNT_SUSPENDED_BY_ADMIN',
          },
        });
      }

      // Record audit log
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'USER_STATUS_UPDATED',
          entity: 'User',
          entityId: userId,
          metadata: {
            previousStatus: user.status,
            newStatus: dto.status,
            reason: dto.reason ?? null,
          },
        },
      });

      // Send notification if service available
      if (this.notificationsService) {
        await this.notificationsService.createNotification(
          {
            userId,
            type: NotificationType.JOB_REJECTED, // general system alert
            title: `Account Status Updated: ${dto.status}`,
            body: dto.reason ?? `Your account status has been changed to ${dto.status}.`,
            data: { status: dto.status, reason: dto.reason },
          },
          tx,
        );
      }

      return updatedUser;
    });
  }

  /**
   * Submits a new violation report against a Job or User.
   */
  async createReport(reporterId: string, dto: CreateReportDto) {
    const rawType = (dto.targetType || '').toUpperCase();
    if (
      rawType !== ReportTargetType.JOB &&
      rawType !== ReportTargetType.COMPANY &&
      rawType !== ReportTargetType.USER
    ) {
      throw new BadRequestException({
        code: 'INVALID_TARGET_TYPE',
        message: 'targetType must be one of: JOB, COMPANY, USER',
      });
    }
    const targetType = rawType as ReportTargetType;

    // Validate target entity existence
    if (targetType === ReportTargetType.JOB) {
      const job = await this.db.client.job.findUnique({
        where: { id: dto.targetId },
      });
      if (!job) {
        throw new NotFoundException({
          code: 'JOB_NOT_FOUND',
          message: 'Reported job not found',
        });
      }
    } else if (targetType === ReportTargetType.COMPANY) {
      const company = await this.db.client.company.findUnique({
        where: { id: dto.targetId },
      });
      if (!company) {
        throw new NotFoundException({
          code: 'COMPANY_NOT_FOUND',
          message: 'Reported company not found',
        });
      }
    } else if (targetType === ReportTargetType.USER) {
      const targetUser = await this.db.client.user.findUnique({
        where: { id: dto.targetId },
      });
      if (!targetUser) {
        throw new NotFoundException({
          code: 'USER_NOT_FOUND',
          message: 'Reported user not found',
        });
      }
    }

    return this.db.client.$transaction(async (tx) => {
      const report = await tx.report.create({
        data: {
          reporterId,
          targetType,
          targetId: dto.targetId,
          reason: dto.reason,
          status: 'OPEN',
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: reporterId,
          action: 'REPORT_CREATED',
          entity: 'Report',
          entityId: report.id,
          metadata: {
            targetType,
            targetId: dto.targetId,
            reason: dto.reason,
            details: dto.details ?? null,
          },
        },
      });

      return report;
    });
  }

  /**
   * Retrieves paginated reports for admin review.
   */
  async getReports(query: QueryAdminReportsDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ReportWhereInput = {};

    if (query.status) {
      where.status = query.status.toUpperCase();
    }

    if (query.targetType) {
      where.targetType = query.targetType.toUpperCase();
    }

    const [items, total] = await Promise.all([
      this.db.client.report.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.db.client.report.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Retrieves specific report by ID.
   */
  async getReportById(id: string) {
    const report = await this.db.client.report.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException({
        code: 'REPORT_NOT_FOUND',
        message: 'Report not found',
      });
    }

    return report;
  }

  /**
   * Updates report status (e.g. REVIEWING, RESOLVED, DISMISSED) and logs audit trail.
   */
  async updateReportStatus(adminId: string, reportId: string, dto: UpdateReportStatusDto) {
    const report = await this.getReportById(reportId);
    const nextStatus = dto.status.toUpperCase();

    return this.db.client.$transaction(async (tx) => {
      const updatedReport = await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          resolvedAt: nextStatus === 'RESOLVED' || nextStatus === 'DISMISSED' ? new Date() : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'REPORT_STATUS_UPDATED',
          entity: 'Report',
          entityId: reportId,
          metadata: {
            previousStatus: report.status,
            newStatus: nextStatus,
            resolutionNotes: dto.resolutionNotes ?? null,
          },
        },
      });

      return updatedReport;
    });
  }

  /**
   * Queries audit logs with filtering and actor details.
   */
  async getAuditLogs(query: QueryAuditLogsDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {};

    if (query.action) {
      where.action = query.action;
    }

    if (query.entity) {
      where.entity = query.entity;
    }

    if (query.actorId) {
      where.actorId = query.actorId;
    }

    const [items, total] = await Promise.all([
      this.db.client.auditLog.findMany({
        where,
        include: {
          actor: {
            select: { id: true, email: true, role: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.db.client.auditLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Aggregates platform dashboard metrics for Admin Dashboard (CM-095).
   */
  async getDashboardMetrics() {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      pendingUsers,
      studentUsers,
      employerUsers,
      adminUsers,
      totalCompanies,
      verifiedCompanies,
      pendingCompanies,
      rejectedCompanies,
      totalJobs,
      publishedJobs,
      pendingApprovalJobs,
      rejectedJobs,
      totalApplications,
      submittedApps,
      reviewingApps,
      shortlistedApps,
      interviewApps,
      acceptedApps,
      rejectedApps,
      totalReports,
      openReports,
      reviewingReports,
      resolvedReports,
      dismissedReports,
      recentActivities,
    ] = await Promise.all([
      this.db.client.user.count(),
      this.db.client.user.count({ where: { status: AccountStatus.ACTIVE } }),
      this.db.client.user.count({ where: { status: AccountStatus.SUSPENDED } }),
      this.db.client.user.count({ where: { status: AccountStatus.PENDING_VERIFICATION } }),
      this.db.client.user.count({ where: { role: UserRole.STUDENT } }),
      this.db.client.user.count({ where: { role: UserRole.EMPLOYER } }),
      this.db.client.user.count({ where: { role: UserRole.ADMIN } }),

      this.db.client.company.count(),
      this.db.client.company.count({ where: { verificationStatus: 'VERIFIED' } }),
      this.db.client.company.count({ where: { verificationStatus: 'PENDING' } }),
      this.db.client.company.count({ where: { verificationStatus: 'REJECTED' } }),

      this.db.client.job.count(),
      this.db.client.job.count({ where: { status: 'PUBLISHED' } }),
      this.db.client.job.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.db.client.job.count({ where: { status: 'REJECTED' } }),

      this.db.client.application.count(),
      this.db.client.application.count({ where: { status: 'SUBMITTED' } }),
      this.db.client.application.count({ where: { status: 'REVIEWING' } }),
      this.db.client.application.count({ where: { status: 'SHORTLISTED' } }),
      this.db.client.application.count({ where: { status: 'INTERVIEW' } }),
      this.db.client.application.count({ where: { status: 'ACCEPTED' } }),
      this.db.client.application.count({ where: { status: 'REJECTED' } }),

      this.db.client.report.count(),
      this.db.client.report.count({ where: { status: 'OPEN' } }),
      this.db.client.report.count({ where: { status: 'REVIEWING' } }),
      this.db.client.report.count({ where: { status: 'RESOLVED' } }),
      this.db.client.report.count({ where: { status: 'DISMISSED' } }),

      this.db.client.auditLog.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, email: true, role: true } },
        },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        suspended: suspendedUsers,
        pending: pendingUsers,
        byRole: {
          STUDENT: studentUsers,
          EMPLOYER: employerUsers,
          ADMIN: adminUsers,
        },
      },
      companies: {
        total: totalCompanies,
        verified: verifiedCompanies,
        pending: pendingCompanies,
        rejected: rejectedCompanies,
      },
      jobs: {
        total: totalJobs,
        published: publishedJobs,
        pendingApproval: pendingApprovalJobs,
        rejected: rejectedJobs,
      },
      applications: {
        total: totalApplications,
        byStatus: {
          SUBMITTED: submittedApps,
          REVIEWING: reviewingApps,
          SHORTLISTED: shortlistedApps,
          INTERVIEW: interviewApps,
          ACCEPTED: acceptedApps,
          REJECTED: rejectedApps,
        },
      },
      reports: {
        total: totalReports,
        open: openReports,
        reviewing: reviewingReports,
        resolved: resolvedReports,
        dismissed: dismissedReports,
      },
      recentActivities,
    };
  }
}
