import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import {
  CreateInvitationDto,
  CreateJoinRequestDto,
  CreateStartupProjectDto,
  DecideStartupRequestDto,
  QueryStartupProjectsDto,
  QueryTeammatesDto,
  StartupAiFitDto,
  UpdateStartupAvailabilityDto,
  UpdateStartupProjectDto,
} from './dto/startup.dto.js';
import { StartupsService } from './startups.service.js';

const uuidPipe = () =>
  new ParseUUIDPipe({
    exceptionFactory: () =>
      new NotFoundException({ code: 'RESOURCE_NOT_FOUND' }),
  });

@ApiTags('startup-hub')
@ApiBearerAuth()
@Controller('startups')
@UseGuards(AuthGuard, RolesGuard)
@Roles('STUDENT')
export class StartupsController {
  constructor(private readonly startups: StartupsService) {}

  @Get('projects')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Explore active student startup projects with viewer skill fit' })
  listProjects(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryStartupProjectsDto,
  ) {
    return this.startups.listProjects(user.id, query);
  }

  @Get('projects/my')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List startup projects founded by the authenticated student' })
  listMyProjects(@CurrentUser() user: AuthenticatedUser) {
    return this.startups.listMyProjects(user.id);
  }

  @Post('projects')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Create a student startup project with open teammate roles (max 3 active)' })
  createProject(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStartupProjectDto,
  ) {
    return this.startups.createProject(user.id, dto);
  }

  @Patch('projects/:projectId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Update own startup project details or lifecycle status' })
  updateProject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId', uuidPipe()) projectId: string,
    @Body() dto: UpdateStartupProjectDto,
  ) {
    return this.startups.updateProject(user.id, projectId, dto);
  }

  @Get('availability/me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get own Open-to-Startup teammate availability profile' })
  getMyAvailability(@CurrentUser() user: AuthenticatedUser) {
    return this.startups.getMyAvailability(user.id);
  }

  @Put('availability/me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Update own Open-to-Startup teammate availability' })
  updateMyAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateStartupAvailabilityDto,
  ) {
    return this.startups.updateMyAvailability(user.id, dto);
  }

  @Get('teammates')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Browse students open to joining a startup (privacy-safe: hides CV & email)' })
  listTeammates(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryTeammatesDto,
  ) {
    return this.startups.listAvailableTeammates(user.id, query);
  }

  @Post('projects/:projectId/requests')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Request to join a startup project role with optional CV attachment' })
  createJoinRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId', uuidPipe()) projectId: string,
    @Body() dto: CreateJoinRequestDto,
  ) {
    return this.startups.createJoinRequest(user.id, projectId, dto);
  }

  @Post('projects/:projectId/invitations')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Founder invites an available student teammate to a project role' })
  createInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId', uuidPipe()) projectId: string,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.startups.createInvitation(user.id, projectId, dto);
  }

  @Get('requests/me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List own sent startup applications and received founder invitations' })
  listMyRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.startups.listMyRequests(user.id);
  }

  @Post('requests/:requestId/decision')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Accept, reject, or withdraw a startup membership request or invitation' })
  decideRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', uuidPipe()) requestId: string,
    @Body() dto: DecideStartupRequestDto,
  ) {
    return this.startups.decideRequest(user.id, requestId, dto);
  }

  @Get('requests/:requestId/cv/download')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Authorized founder downloads CV attached to a startup join request' })
  async downloadRequestCv(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', uuidPipe()) requestId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.startups.downloadRequestCv(user.id, requestId);
    const safeName = file.originalName.replace(/[^\w.-]/g, '_');
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    return new StreamableFile(file.bytes);
  }

  @Post('requests/:requestId/ai-fit')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Run advisory AI CV & profile teammate-fit analysis for a startup request' })
  getRequestAiFit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', uuidPipe()) requestId: string,
    @Body() dto: StartupAiFitDto,
  ) {
    return this.startups.getRequestAiFit(user.id, requestId, dto);
  }
}
