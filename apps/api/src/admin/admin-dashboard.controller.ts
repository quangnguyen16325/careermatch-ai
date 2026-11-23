import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import { AdminService } from './admin.service.js';

@ApiTags('admin-dashboard')
@Controller('admin/dashboard')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminDashboardController {
  constructor(private readonly adminService: AdminService) {}

  @Get('metrics')
  @ApiOperation({ summary: 'Admin get platform statistics and metrics summary' })
  @ApiResponse({ status: 200, description: 'Dashboard metrics returned successfully' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  async getMetrics() {
    return this.adminService.getDashboardMetrics();
  }

  @Get('summary')
  @ApiOperation({ summary: 'Admin get platform statistics and metrics summary (alias)' })
  @ApiResponse({ status: 200, description: 'Dashboard metrics returned successfully' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  async getSummary() {
    return this.adminService.getDashboardMetrics();
  }
}
