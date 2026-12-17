import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  MaxLength,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { NotificationType } from '../../generated/prisma/enums.js';

export class CreateNotificationDto {
  @ApiPropertyOptional({
    description: 'Stable recipient-scoped key for an idempotent domain event',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  eventKey?: string;

  @ApiProperty({ description: 'Target user ID (UUID)' })
  @IsUUID('4')
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({
    enum: NotificationType,
    description: 'Notification event type',
  })
  @IsEnum(NotificationType)
  @IsNotEmpty()
  type!: NotificationType;

  @ApiProperty({ example: 'Application Shortlisted' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({
    example: 'Your application for Frontend Engineer has been shortlisted.',
  })
  @IsString()
  @IsNotEmpty()
  body!: string;

  @ApiPropertyOptional({
    description: 'Optional JSON payload with context data',
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}
