import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CompanySocialLinksDto } from './create-company.dto.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeTagList = ({ value }: { value: unknown }) => {
  if (!Array.isArray(value)) return value;
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return value;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
  }
  return normalized;
};

export class UpdateCompanyDto {
  @ApiPropertyOptional({ example: 'TechCorp Vietnam', minLength: 2, maxLength: 255 })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(2, 255)
  name?: string;

  @ApiPropertyOptional({
    example: 'Building cloud-native software products for Southeast Asia',
    maxLength: 180,
    nullable: true,
  })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(180)
  tagline?: string | null;

  @ApiPropertyOptional({
    example: 'Leading technology solutions provider',
    maxLength: 5000,
    nullable: true,
  })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({ example: 'https://techcorp.vn', maxLength: 255, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(255)
  website?: string | null;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City, Vietnam', maxLength: 255, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(255)
  location?: string | null;

  @ApiPropertyOptional({
    example: 'Floor 12, Bitexco Tower, District 1, Ho Chi Minh City',
    maxLength: 400,
    nullable: true,
  })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(400)
  address?: string | null;

  @ApiPropertyOptional({ example: 'Information Technology', maxLength: 120, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(120)
  industry?: string | null;

  @ApiPropertyOptional({ example: '51-200', maxLength: 50, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(50)
  companySize?: string | null;

  @ApiPropertyOptional({ example: 2018, minimum: 1800, maximum: 2100, nullable: true })
  @Transform(({ value }: { value: unknown }) =>
    value === '' || value === null ? null : value === undefined ? undefined : Number(value),
  )
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsInt()
  @Min(1800)
  @Max(2100)
  foundedYear?: number | null;

  @ApiPropertyOptional({ example: 'careers@techcorp.vn', maxLength: 255, nullable: true })
  @Transform(({ value }: { value: unknown }) => {
    if (value === null || value === undefined) return value;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string | null;

  @ApiPropertyOptional({ example: '+84 28 3823 4567', maxLength: 40, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(40)
  contactPhone?: string | null;

  @ApiPropertyOptional({ type: [String], nullable: true })
  @Transform(normalizeTagList)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  benefits?: string[] | null;

  @ApiPropertyOptional({ type: [String], nullable: true })
  @Transform(normalizeTagList)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  techStack?: string[] | null;

  @ApiPropertyOptional({ type: CompanySocialLinksDto, nullable: true })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @ValidateNested()
  @Type(() => CompanySocialLinksDto)
  socialLinks?: CompanySocialLinksDto | null;

  @ApiPropertyOptional({ example: '0312345678', minLength: 6, maxLength: 50, nullable: true })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Length(6, 50)
  taxCode?: string | null;
}
