import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { JobSkillInputDto } from './job-skill.dto.js';

export class CreateJobDto {

  @ApiPropertyOptional({ maxLength: 48, nullable: true })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsOptional()
  @IsString()
  @IsIn(['Full-time', 'Part-time', 'Contract', 'Internship'])
  @MaxLength(48)
  employmentType?: string | null;

  @ApiPropertyOptional({ maxLength: 180, nullable: true })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsOptional()
  @IsString()
  @MaxLength(180)
  salary?: string | null;

  @ApiPropertyOptional({ maxLength: 160, nullable: true })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  experienceLevel?: string | null;

  @ApiPropertyOptional({ maxLength: 4000, nullable: true })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  requirements?: string | null;

  @ApiPropertyOptional({ maxLength: 4000, nullable: true })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  benefits?: string | null;

  @ApiProperty({ example: 'Senior Backend Engineer', minLength: 3, maxLength: 255 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(3, 255)
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    example: 'We are looking for a Node.js / NestJS engineer...',
    minLength: 10,
    maxLength: 10000,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(10, 10000)
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City, Vietnam', maxLength: 255 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ example: 'HYBRID', enum: ['ONSITE', 'HYBRID', 'REMOTE'] })
  @IsOptional()
  @IsIn(['ONSITE', 'HYBRID', 'REMOTE'])
  workMode?: string;

  @ApiPropertyOptional({ example: 'c0000000-0000-0000-0000-000000000001' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ type: [JobSkillInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JobSkillInputDto)
  skills?: JobSkillInputDto[];
}
