import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VerifyCompanyDto } from '../src/companies/dto/verify-company.dto.js';
import { ModerateJobDto } from '../src/jobs/dto/moderate-job.dto.js';
import { VerificationStatus, JobStatus } from '../src/generated/prisma/enums.js';

describe('Moderation DTO & Administrative Review Boundaries [CM-083, CM-094, CM-030]', () => {
  describe('VerifyCompanyDto Input Boundaries', () => {
    it('accepts valid VERIFIED and REJECTED statuses and auto-trims reason whitespace', async () => {
      const verifiedDto = plainToInstance(VerifyCompanyDto, {
        status: VerificationStatus.VERIFIED,
        reason: '   Business registration documents match official tax database records.   ',
      });
      const verifiedErrors = await validate(verifiedDto);
      expect(verifiedErrors).toHaveLength(0);
      expect(verifiedDto.status).toBe(VerificationStatus.VERIFIED);
      expect(verifiedDto.reason).toBe(
        'Business registration documents match official tax database records.',
      );

      const rejectedDto = plainToInstance(VerifyCompanyDto, {
        status: VerificationStatus.REJECTED,
        reason: 'Tax code is inactive according to General Department of Taxation.',
      });
      const rejectedErrors = await validate(rejectedDto);
      expect(rejectedErrors).toHaveLength(0);
      expect(rejectedDto.status).toBe(VerificationStatus.REJECTED);
    });

    it('rejects invalid or unauthorized verification status values', async () => {
      const invalidDto = plainToInstance(VerifyCompanyDto, {
        status: 'PENDING', // PENDING is initial state, not an allowable moderation target
      });
      const errors = await validate(invalidDto);
      expect(errors.some((e) => e.property === 'status')).toBe(true);
    });

    it('rejects verification reasons exceeding the 1000 character maximum limit', async () => {
      const longDto = plainToInstance(VerifyCompanyDto, {
        status: VerificationStatus.REJECTED,
        reason: 'A'.repeat(1001),
      });
      const errors = await validate(longDto);
      expect(errors.some((e) => e.property === 'reason')).toBe(true);
    });
  });

  describe('ModerateJobDto Input Boundaries', () => {
    it('accepts valid PUBLISHED, REJECTED, and CLOSED statuses and trims reason', async () => {
      const pubDto = plainToInstance(ModerateJobDto, {
        status: JobStatus.PUBLISHED,
      });
      expect(await validate(pubDto)).toHaveLength(0);

      const rejDto = plainToInstance(ModerateJobDto, {
        status: JobStatus.REJECTED,
        reason: '   Salary range is missing, violating content guidelines.   ',
      });
      expect(await validate(rejDto)).toHaveLength(0);
      expect(rejDto.reason).toBe('Salary range is missing, violating content guidelines.');

      const closeDto = plainToInstance(ModerateJobDto, {
        status: JobStatus.CLOSED,
      });
      expect(await validate(closeDto)).toHaveLength(0);
    });

    it('rejects invalid moderation statuses such as DRAFT or unallowed strings', async () => {
      const draftDto = plainToInstance(ModerateJobDto, {
        status: 'DRAFT',
      });
      const errors = await validate(draftDto);
      expect(errors.some((e) => e.property === 'status')).toBe(true);
    });

    it('rejects job moderation reasons exceeding 1000 characters', async () => {
      const longDto = plainToInstance(ModerateJobDto, {
        status: JobStatus.REJECTED,
        reason: 'A'.repeat(1001),
      });
      const errors = await validate(longDto);
      expect(errors.some((e) => e.property === 'reason')).toBe(true);
    });
  });
});
