import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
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
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import { AdminService } from './admin.service.js';
import { QueryAdminReportsDto } from './dto/query-admin-reports.dto.js';
import { UpdateReportStatusDto } from './dto/update-report-status.dto.js';

@ApiTags('admin-reports')
@Controller('admin/reports')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminReportsController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  @ApiOperation({ summary: 'Admin list all reports with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated reports list returned' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  async getReports(@Query() query: QueryAdminReportsDto) {
    return this.adminService.getReports(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Admin get report details by ID' })
  @ApiResponse({ status: 200, description: 'Report details returned' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'REPORT_NOT_FOUND' })
  async getReportById(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.adminService.getReportById(id);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin update report status (e.g. REVIEWING, RESOLVED, DISMISSED)' })
  @ApiResponse({ status: 200, description: 'Report status updated successfully' })
  @ApiResponse({ status: 400, description: 'INVALID_STATUS_OR_RESOLUTION_NOTES_REQUIRED' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'REPORT_NOT_FOUND' })
  async updateReportStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateReportStatusDto,
  ) {
    return this.adminService.updateReportStatus(admin.id, id, dto);
  }
}
