import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminService } from './admin.service.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminReportsController } from './admin-reports.controller.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminAuditLogsController } from './admin-audit-logs.controller.js';
import { ReportsController } from './reports.controller.js';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [
    AdminUsersController,
    AdminReportsController,
    AdminDashboardController,
    AdminAuditLogsController,
    ReportsController,
  ],
  providers: [AdminService, AuthGuard, RolesGuard],
  exports: [AdminService],
})
export class AdminModule {}
