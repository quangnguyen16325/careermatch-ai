import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  StartupProjectStatus,
  StartupStage,
} from '../../generated/prisma/enums.js';

export class StartupRoleSkillDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  skillId!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;
}

export class CreateStartupRoleDto {
  @ApiProperty({ example: 'Backend Co-founder' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @ApiPropertyOptional({ example: 'Own NestJS APIs and PostgreSQL schema' })
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  description?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  slots?: number;

  @ApiPropertyOptional({ type: [StartupRoleSkillDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @ValidateNested({ each: true })
  @Type(() => StartupRoleSkillDto)
  skills?: StartupRoleSkillDto[];
}

export class CreateStartupProjectDto {
  @ApiProperty({ example: 'Campus FoodShare' })
  @IsString()
  @MinLength(3)
  @MaxLength(140)
  title!: string;

  @ApiProperty({ example: 'Reducing campus food waste with real-time student sharing' })
  @IsString()
  @MinLength(5)
  @MaxLength(220)
  tagline!: string;

  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  description!: string;

  @ApiProperty({ example: 'EdTech' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  domain!: string;

  @ApiPropertyOptional({ enum: StartupStage, default: StartupStage.IDEA })
  @IsOptional()
  @IsEnum(StartupStage)
  stage?: StartupStage;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  commitmentHoursPerWeek?: number;

  @ApiPropertyOptional({ example: 'HYBRID' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  workMode?: string;

  @ApiPropertyOptional({
    example: 'Discord: founder#1234 or founder@university.edu',
    description: 'Private contact channel revealed only after ACCEPTED',
  })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  contactChannel?: string;

  @ApiProperty({ type: [CreateStartupRoleDto], minItems: 1, maxItems: 5 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CreateStartupRoleDto)
  roles!: CreateStartupRoleDto[];
}

export class UpdateStartupProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(140)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(220)
  tagline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ enum: StartupStage })
  @IsOptional()
  @IsEnum(StartupStage)
  stage?: StartupStage;

  @ApiPropertyOptional({ enum: StartupProjectStatus })
  @IsOptional()
  @IsEnum(StartupProjectStatus)
  status?: StartupProjectStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  contactChannel?: string;
}

export class QueryStartupProjectsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: StartupStage })
  @IsOptional()
  @IsEnum(StartupStage)
  stage?: StartupStage;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  domain?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class QueryTeammatesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  projectId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  roleId?: string;
}

export class UpdateStartupAvailabilityDto {
  @ApiProperty()
  @IsBoolean()
  isOpen!: boolean;

  @ApiPropertyOptional({ type: [String], example: ['Backend Developer', 'Product Designer'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  desiredRoles?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  commitmentHoursPerWeek?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  pitch?: string;
}

export class CreateJoinRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  roleId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  message?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Optional owned CV attached for Founder review & AI analysis' })
  @IsOptional()
  @IsUUID('4')
  cvId?: string;
}

export class CreateInvitationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  roleId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  studentId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  message?: string;
}

export class DecideStartupRequestDto {
  @ApiProperty({ enum: ['ACCEPTED', 'REJECTED', 'WITHDRAWN'] })
  @IsIn(['ACCEPTED', 'REJECTED', 'WITHDRAWN'])
  decision!: 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
}

export class StartupAiFitDto {
  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'en' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';

  @ApiPropertyOptional({ type: Boolean, example: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  consentToExternalProcessing?: boolean;
}
