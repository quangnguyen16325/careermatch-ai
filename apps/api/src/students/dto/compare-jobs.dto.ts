import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsUUID,
  ValidateIf,
} from 'class-validator';

export class CompareJobsDto {
  @ApiProperty({
    type: [String],
    minItems: 2,
    maxItems: 3,
    description: '2 to 3 unique published job UUIDs to compare side by side',
    example: [
      '10000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000002',
    ],
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  jobIds!: string[];
}

export class CompareJobsAiAdviceDto extends CompareJobsDto {
  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';

  @ApiPropertyOptional({ type: Boolean, example: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  consentToExternalProcessing?: boolean;
}
