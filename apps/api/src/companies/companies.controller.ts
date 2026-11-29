import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import { CompaniesService } from './companies.service.js';
import {
  COMPANY_COVER_MAX_BYTES,
  type CompanyImageUpload,
  type CompanyMediaKind,
} from './company-media.service.js';
import { CreateCompanyDto } from './dto/create-company.dto.js';
import { UpdateCompanyDto } from './dto/update-company.dto.js';

function parseMediaKind(kind: string): CompanyMediaKind {
  if (kind === 'logo' || kind === 'cover') return kind;
  throw new BadRequestException({
    code: 'INVALID_COMPANY_MEDIA_KIND',
    message: 'Media kind must be either "logo" or "cover".',
  });
}

@ApiTags('companies')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create company profile for current employer' })
  @ApiResponse({ status: 201, description: 'Company profile created' })
  @ApiResponse({ status: 400, description: 'INVALID_PAYLOAD or COMPANY_VALIDATION_ERROR' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  @ApiResponse({ status: 409, description: 'COMPANY_ALREADY_EXISTS or TAX_CODE_EXISTS' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCompanyDto,
  ) {
    return this.companiesService.create(user.id, dto);
  }

  @Get('my')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current employer linked company profile' })
  @ApiResponse({ status: 200, description: 'Company details returned' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'COMPANY_NOT_FOUND' })
  getMyCompany(@CurrentUser() user: AuthenticatedUser) {
    return this.companiesService.getMyCompany(user.id);
  }

  @Patch('my')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current employer company profile' })
  @ApiResponse({ status: 200, description: 'Company updated' })
  @ApiResponse({ status: 401, description: 'AUTHENTICATION_REQUIRED' })
  @ApiResponse({ status: 403, description: 'FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'COMPANY_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'TAX_CODE_EXISTS' })
  updateMyCompany(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.companiesService.updateMyCompany(user.id, dto);
  }

  @Post('my/media/:kind')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: COMPANY_COVER_MAX_BYTES,
        files: 1,
        fields: 0,
        parts: 2,
      },
    }),
  )
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload company logo or cover image (PNG/JPG/WebP)' })
  uploadMyCompanyMedia(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind') kind: string,
    @UploadedFile() file: CompanyImageUpload | undefined,
  ) {
    return this.companiesService.uploadMedia(user.id, parseMediaKind(kind), file);
  }

  @Delete('my/media/:kind')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove company logo or cover image' })
  deleteMyCompanyMedia(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind') kind: string,
  ) {
    return this.companiesService.deleteMedia(user.id, parseMediaKind(kind));
  }

  @Get(':id/media/:kind')
  @Header('Cache-Control', 'public, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cross-Origin-Resource-Policy', 'same-origin')
  @ApiOperation({ summary: 'Get public company logo or cover image' })
  async getPublicMedia(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () =>
          new NotFoundException({ code: 'COMPANY_NOT_FOUND' }),
      }),
    )
    id: string,
    @Param('kind') kind: string,
  ) {
    const file = await this.companiesService.getPublicMedia(
      id,
      parseMediaKind(kind),
    );
    return new StreamableFile(file.bytes, {
      type: file.mimeType,
      length: file.bytes.length,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get public company profile by id' })
  @ApiResponse({ status: 200, description: 'Public company information' })
  @ApiResponse({ status: 404, description: 'COMPANY_NOT_FOUND' })
  getById(@Param('id') id: string) {
    return this.companiesService.getById(id);
  }
}
