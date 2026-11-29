import { analysisResponseSchema } from './cv-analysis.schema.js';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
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
import { StudentValidationFilter } from '../students/student-validation.filter.js';
import { CvAnalysisService } from './cv-analysis.service.js';
class StartAnalysisDto {
  @ApiPropertyOptional({
    type: Boolean,
    example: true,
    description:
      'Per-analysis permission for external AI processing; required true for Gemini or Groq.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  consentToExternalProcessing?: boolean;
}
class ReviewDto extends StartAnalysisDto {
  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}
const uuid = () =>
  new ParseUUIDPipe({
    exceptionFactory: () =>
      new NotFoundException({ code: 'RESOURCE_NOT_FOUND' }),
  });
@ApiTags('student-cv-analysis')
@ApiBearerAuth()
@Controller('students/me/cvs/:cvId/analyses')
@UseGuards(AuthGuard, RolesGuard)
@Roles('STUDENT')
@UseFilters(StudentValidationFilter)
export class CvAnalysisController {
  constructor(private readonly analyses: CvAnalysisService) {}
  @Post()
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Queue owned CV analysis; consent required for external AI',
  })
  @ApiResponse({
    status: 202,
    description: 'Durably queued; poll the owned analysis URL',
    schema: analysisResponseSchema,
  })
  @ApiResponse({ status: 409, description: 'CV_ANALYSIS_IN_PROGRESS' })
  start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId', uuid()) cvId: string,
    @Body() body?: StartAnalysisDto,
  ) {
    return this.analyses.start(
      user.id,
      cvId,
      body?.consentToExternalProcessing === true,
    );
  }
  @Get(':analysisId')
  @ApiResponse({ status: 200, schema: analysisResponseSchema })
  @Header('Cache-Control', 'no-store')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId', uuid()) cvId: string,
    @Param('analysisId', uuid()) id: string,
  ) {
    return this.analyses.get(user.id, cvId, id);
  }
  @Post(':analysisId/ai-review')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Generate actionable AI feedback and role suggestions for a completed CV analysis',
  })
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId', uuid()) cvId: string,
    @Param('analysisId', uuid()) id: string,
    @Body() body?: ReviewDto,
  ) {
    return this.analyses.review(
      user.id,
      cvId,
      id,
      body?.consentToExternalProcessing === true,
      body?.locale ?? 'en',
    );
  }
}
