import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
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
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import {
  StudentProfileMediaService,
  parseStudentMediaKind,
} from './student-media.service.js';
import {
  STUDENT_COVER_MAX_BYTES,
  type StudentImageUpload,
} from './student-media-storage.service.js';
@ApiTags('student-profile')
@ApiBearerAuth()
@Controller('students/me/profile/media')
@UseGuards(AuthGuard, RolesGuard)
@Roles('STUDENT')
export class StudentMediaController {
  constructor(private readonly media: StudentProfileMediaService) {}
  @Post(':kind')
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary: 'Replace own avatar (2 MiB) or cover (4 MiB), PNG/JPEG/WebP',
  })
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: STUDENT_COVER_MAX_BYTES,
        files: 1,
        fields: 0,
        parts: 2,
      },
    }),
  )
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind') kind: string,
    @UploadedFile() file?: StudentImageUpload,
  ) {
    return this.media.change(user.id, parseStudentMediaKind(kind), file);
  }
  @Delete(':kind')
  @Header('Cache-Control', 'no-store')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('kind') kind: string) {
    return this.media.change(
      user.id,
      parseStudentMediaKind(kind),
      undefined,
      true,
    );
  }
  @Get(':kind')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async read(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kind') kind: string,
  ) {
    const image = await this.media.read(user.id, parseStudentMediaKind(kind));
    return new StreamableFile(image.bytes, {
      type: image.mimeType,
      length: image.bytes.length,
    });
  }
}
