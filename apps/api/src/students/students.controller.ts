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
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiPropertyOptional,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IsBoolean, IsIn, ValidateIf } from 'class-validator';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import {
  CreateProfileDto,
  ReplaceSkillsDto,
  UpdateProfileDto,
} from './dto/profile.dto.js';
import { StudentValidationFilter } from './student-validation.filter.js';
import { QueryRecommendationsDto } from './dto/query-recommendations.dto.js';
import {
  CompareJobsAiAdviceDto,
  CompareJobsDto,
} from './dto/compare-jobs.dto.js';
import { JobComparisonService } from './job-comparison.service.js';
import { JobRecommendationsService } from './job-recommendations.service.js';
import { StudentsService } from './students.service.js';
class JobFitAdviceDto {
  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';

  @ApiPropertyOptional({ type: Boolean, example: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  consentToExternalProcessing?: boolean;
}

@ApiTags('student-profile')
@ApiBearerAuth()
@UseFilters(StudentValidationFilter)
@ApiResponse({ status: 400, description: 'VALIDATION_ERROR' })
@Controller('students/me')
@UseGuards(AuthGuard, RolesGuard)
@Roles('STUDENT')
@ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
@ApiResponse({ status: 403, description: 'FORBIDDEN' })
export class StudentsController {
  constructor(
    private readonly students: StudentsService,
    private readonly recommendations: JobRecommendationsService,
    private readonly comparison: JobComparisonService,
  ) {}

  @Get('recommendations')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get ranked published jobs with advisory match explanations',
  })
  @ApiResponse({
    status: 503,
    description: 'Recommendation service unavailable',
  })
  getRecommendations(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryRecommendationsDto,
  ) {
    return this.recommendations.getRecommendations(user.id, query);
  }

  @Post('recommendations/:jobId/ai-advice')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Generate personalized AI job-fit insights and preparation steps for a published job',
  })
  getJobFitAdvice(
    @CurrentUser() user: AuthenticatedUser,
    @Param(
      'jobId',
      new ParseUUIDPipe({
        exceptionFactory: () =>
          new NotFoundException({ code: 'RESOURCE_NOT_FOUND' }),
      }),
    )
    jobId: string,
    @Body() body?: JobFitAdviceDto,
  ) {
    return this.recommendations.getJobFitAdvice(
      user.id,
      jobId,
      body?.consentToExternalProcessing === true,
      body?.locale ?? 'en',
    );
  }

  @Post('jobs/compare')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Compare 2 to 3 published jobs side by side with match scores and skill gaps',
  })
  @ApiResponse({ status: 404, description: 'JOB_NOT_FOUND' })
  @ApiResponse({
    status: 503,
    description: 'Job comparison scoring unavailable',
  })
  compareJobs(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompareJobsDto,
  ) {
    return this.comparison.compareJobs(user.id, dto.jobIds);
  }

  @Post('jobs/compare/ai-advice')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Generate advisory AI pros/cons and application priority ranking for 2 to 3 published jobs',
  })
  @ApiResponse({ status: 404, description: 'JOB_NOT_FOUND' })
  @ApiResponse({
    status: 503,
    description: 'AI comparison advisor unavailable',
  })
  getJobComparisonAiAdvice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompareJobsAiAdviceDto,
  ) {
    return this.comparison.getComparisonAiAdvice(user.id, dto);
  }

  @Get('profile')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get the authenticated Student career profile' })
  @ApiResponse({ status: 404, description: 'RESOURCE_NOT_FOUND' })
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.students.getProfile(user.id);
  }
  @Post('profile')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Create a missing profile for the authenticated Student',
  })
  @ApiResponse({ status: 409, description: 'PROFILE_ALREADY_EXISTS' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProfileDto,
  ) {
    return this.students.createProfile(user.id, dto);
  }
  @Patch('profile')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Update own career profile with optimistic concurrency',
  })
  @ApiResponse({ status: 409, description: 'PROFILE_VERSION_CONFLICT' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.students.updateProfile(user.id, dto);
  }
  @Put('skills')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Replace own confirmed catalog skills atomically' })
  @ApiResponse({ status: 409, description: 'PROFILE_VERSION_CONFLICT' })
  skills(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReplaceSkillsDto,
  ) {
    return this.students.replaceSkills(user.id, dto);
  }
}
