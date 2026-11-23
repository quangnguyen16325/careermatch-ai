import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const supplied = (_: unknown, value: unknown) => value !== undefined;
const nonNull = (_: unknown, value: unknown) =>
  value !== undefined && value !== null;

export class EducationDto {
  @ApiProperty({ maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  institution!: string;
  @ApiProperty({ maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  qualification!: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 200 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(200)
  fieldOfStudy?: string | null;
  @ApiProperty({ example: '2024-09-01', format: 'date' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;
  @ApiPropertyOptional({ nullable: true, format: 'date' })
  @ValidateIf(nonNull)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}
export class ExperienceDto {
  @ApiProperty({ maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  employer!: string;
  @ApiProperty({ maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title!: string;
  @ApiProperty({ example: '2025-06-01', format: 'date' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;
  @ApiPropertyOptional({ nullable: true, format: 'date' })
  @ValidateIf(nonNull)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}
export class ProjectDto {
  @ApiProperty({ maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  name!: string;
  @ApiProperty({ maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  description!: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 2048 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(2048)
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    disallow_auth: true,
  })
  url?: string | null;
}
export class ProfileFieldsDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 120 })
  @Transform(trim)
  @ValidateIf(supplied)
  @IsString()
  @Length(1, 120)
  fullName?: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 160 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(160)
  headline?: string | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 5000 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(5000)
  biography?: string | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(2000)
  careerGoal?: string | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 160 })
  @Transform(trim)
  @ValidateIf(nonNull)
  @IsString()
  @MaxLength(160)
  location?: string | null;
  @ApiPropertyOptional({ nullable: true, minimum: 1900, maximum: 2100 })
  @ValidateIf(nonNull)
  @IsInt()
  @Min(1900)
  @Max(2100)
  graduationYear?: number | null;
  @ApiPropertyOptional({ type: [EducationDto], maxItems: 20 })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => EducationDto)
  education?: EducationDto[];
  @ApiPropertyOptional({ type: [ExperienceDto], maxItems: 20 })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ExperienceDto)
  experience?: ExperienceDto[];
  @ApiPropertyOptional({ type: [ProjectDto], maxItems: 20 })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ProjectDto)
  projects?: ProjectDto[];
}
export class CreateProfileDto extends OmitType(ProfileFieldsDto, [
  'fullName',
] as const) {
  @ApiProperty({ minLength: 1, maxLength: 120 })
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  fullName!: string;
}
export class UpdateProfileDto extends ProfileFieldsDto {
  @ApiProperty({
    description: 'Version from the most recent profile response',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  expectedVersion!: number;
}
export class SelectedSkillDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() skillId!: string;
  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 5 })
  @ValidateIf(nonNull)
  @IsInt()
  @Min(1)
  @Max(5)
  level?: number | null;
}
export class ReplaceSkillsDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  expectedVersion!: number;
  @ApiProperty({ type: [SelectedSkillDto], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique((item: SelectedSkillDto) =>
    typeof item?.skillId === 'string'
      ? item.skillId.toLowerCase()
      : item?.skillId,
  )
  @ValidateNested({ each: true })
  @Type(() => SelectedSkillDto)
  skills!: SelectedSkillDto[];
}
