import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { StudentValidationFilter } from '../students/student-validation.filter.js';
import { CV_MAX_BYTES, type CvUpload } from './cv-file.js';
import { CvAnalysisService } from './cv-analysis.service.js';
import { CvsService } from './cvs.service.js';
class CvQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
}
@ApiTags('student-cvs')
@ApiBearerAuth()
@Controller('students/me/cvs')
@UseGuards(AuthGuard, RolesGuard)
@Roles('STUDENT')
@UseFilters(StudentValidationFilter)
export class CvsController {
  constructor(
    private readonly cvs: CvsService,
    private readonly analyses: CvAnalysisService,
  ) {}
  @Get('ai-status')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get active AI engine status and external consent requirement' })
  aiStatus() {
    return this.analyses.getAiStatus();
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CV_MAX_BYTES, files: 1, fields: 0, parts: 2 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload one owned PDF/DOCX, at most 10 MiB' })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: CvUpload | undefined,
  ) {
    return this.cvs.upload(user.id, file);
  }
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: CvQuery) {
    return this.cvs.list(user.id, query.page, query.pageSize);
  }
  @Get(':cvId/download')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param(
      'cvId',
      new ParseUUIDPipe({
        exceptionFactory: () =>
          new NotFoundException({ code: 'RESOURCE_NOT_FOUND' }),
      }),
    )
    id: string,
  ) {
    const file = await this.cvs.download(user.id, id);
    const encoded = encodeURIComponent(file.name).replace(
      /['()*]/g,
      (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
    );
    return new StreamableFile(file.bytes, {
      type: file.mimeType,
      disposition: `attachment; filename="cv.${file.mimeType === 'application/pdf' ? 'pdf' : 'docx'}"; filename*=UTF-8''${encoded}`,
      length: file.bytes.length,
    });
  }
  @Delete(':cvId')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param(
      'cvId',
      new ParseUUIDPipe({
        exceptionFactory: () =>
          new NotFoundException({ code: 'RESOURCE_NOT_FOUND' }),
      }),
    )
    id: string,
  ) {
    await this.cvs.delete(user.id, id);
  }
}
