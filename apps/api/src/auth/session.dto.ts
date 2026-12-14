import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const REFRESH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class LoginDto {
  @ApiProperty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ writeOnly: true })
  @IsString()
  @Length(12, 128)
  password: string;
}

export class MobileRefreshTokenDto {
  @ApiProperty({ writeOnly: true, description: 'Opaque refresh token stored in mobile SecureStore' })
  @IsString()
  @Matches(REFRESH_TOKEN_PATTERN)
  refreshToken: string;
}

export class MobileLogoutDto {
  @ApiPropertyOptional({ writeOnly: true })
  @IsOptional()
  @IsString()
  @Matches(REFRESH_TOKEN_PATTERN)
  refreshToken?: string;
}
