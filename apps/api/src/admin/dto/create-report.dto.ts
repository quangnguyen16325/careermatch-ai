import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export enum ReportTargetType {
  JOB = 'JOB',
  COMPANY = 'COMPANY',
  USER = 'USER',
}

export class CreateReportDto {
  @ApiProperty({
    enum: ReportTargetType,
    example: ReportTargetType.JOB,
    description: 'Target entity type (JOB, COMPANY, USER)',
  })
  @IsEnum(ReportTargetType, {
    message: 'targetType must be one of: JOB, COMPANY, USER',
  })
  @IsNotEmpty()
  targetType!: ReportTargetType;

  @ApiProperty({ example: '00000000-0000-0000-0000-000000000001', description: 'ID of target entity' })
  @IsUUID('4')
  @IsNotEmpty()
  targetId!: string;

  @ApiProperty({ example: 'Spam or misleading job description' })
  @IsString()
  @IsNotEmpty()
  reason!: string;

  @ApiPropertyOptional({ example: 'Additional context details about the violation' })
  @IsOptional()
  @IsString()
  details?: string;
}
