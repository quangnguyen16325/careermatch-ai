import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { AccountStatus } from '../../generated/prisma/enums.js';

export const SUPPORTED_MODERATION_STATUSES = [
  AccountStatus.ACTIVE,
  AccountStatus.SUSPENDED,
] as const;

export type SupportedModerationStatus = (typeof SUPPORTED_MODERATION_STATUSES)[number];

export class UpdateUserStatusDto {
  @ApiProperty({
    enum: [AccountStatus.ACTIVE, AccountStatus.SUSPENDED],
    example: AccountStatus.SUSPENDED,
    description: 'Target account status. Admin moderation only allows ACTIVE or SUSPENDED.',
  })
  @IsIn([AccountStatus.ACTIVE, AccountStatus.SUSPENDED], {
    message: 'status must be either ACTIVE or SUSPENDED',
  })
  @IsNotEmpty()
  status!: AccountStatus;

  @ApiPropertyOptional({ example: 'Violation of community guidelines' })
  @IsOptional()
  @IsString()
  reason?: string;
}
