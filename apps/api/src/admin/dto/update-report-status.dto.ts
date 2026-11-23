import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateReportStatusDto {
  @ApiProperty({
    example: 'RESOLVED',
    enum: ['OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED'],
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED'])
  status!: string;

  @ApiPropertyOptional({ example: 'Job posting updated and compliant with policies' })
  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}
