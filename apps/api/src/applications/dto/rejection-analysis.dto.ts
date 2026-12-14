import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class RejectionAnalysisDto {
  @ApiPropertyOptional({ type: Boolean, example: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  consentToExternalProcessing?: boolean;

  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}

export class RejectionAnalysisProgressDto {
  @ApiPropertyOptional({ type: [String], example: ['0', '2'] })
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(2, { each: true })
  completedActionIds!: string[];
}

export class UpdateRejectionImprovementDraftDto {
  @IsObject()
  @IsNotEmpty()
  content!: Record<string, unknown>;
}
