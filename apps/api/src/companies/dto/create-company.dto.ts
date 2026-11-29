import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimStringOrUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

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

export class CompanySocialLinksDto {
  @ApiPropertyOptional({ example: 'https://linkedin.com/company/techcorp' })
  @Transform(trimStringOrUndefined)
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(300)
  linkedin?: string;

  @ApiPropertyOptional({ example: 'https://github.com/techcorp' })
  @Transform(trimStringOrUndefined)
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(300)
  github?: string;

  @ApiPropertyOptional({ example: 'https://facebook.com/techcorp' })
  @Transform(trimStringOrUndefined)
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(300)
  facebook?: string;
}

export class CreateCompanyDto {
  @ApiProperty({ example: 'TechCorp Vietnam', minLength: 2, maxLength: 255 })
  @Transform(trimString)
  @IsString()
  @Length(2, 255)
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    example: 'Building cloud-native software products for Southeast Asia',
    maxLength: 180,
  })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(180)
  tagline?: string;

  @ApiPropertyOptional({
    example: 'Leading technology solutions provider',
    maxLength: 5000,
  })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ example: 'https://techcorp.vn', maxLength: 255 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City, Vietnam', maxLength: 255 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({
    example: 'Floor 12, Bitexco Tower, District 1, Ho Chi Minh City',
    maxLength: 400,
  })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string;

  @ApiPropertyOptional({ example: 'Information Technology', maxLength: 120 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ example: '51-200', maxLength: 50 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  companySize?: string;

  @ApiPropertyOptional({ example: 2018, minimum: 1800, maximum: 2100 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1800)
  @Max(2100)
  foundedYear?: number;

  @ApiPropertyOptional({ example: 'careers@techcorp.vn', maxLength: 255 })
  @Transform(trimStringOrUndefined)
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string;

  @ApiPropertyOptional({ example: '+84 28 3823 4567', maxLength: 40 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string;

  @ApiPropertyOptional({
    example: ['13th month salary', 'Hybrid work', 'MacBook Pro provided'],
    type: [String],
  })
  @Transform(normalizeTagList)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  benefits?: string[];

  @ApiPropertyOptional({
    example: ['TypeScript', 'NestJS', 'PostgreSQL', 'Docker'],
    type: [String],
  })
  @Transform(normalizeTagList)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  techStack?: string[];

  @ApiPropertyOptional({ type: CompanySocialLinksDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CompanySocialLinksDto)
  socialLinks?: CompanySocialLinksDto;

  @ApiPropertyOptional({ example: '0312345678', minLength: 6, maxLength: 50 })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @Length(6, 50)
  taxCode?: string;
}
