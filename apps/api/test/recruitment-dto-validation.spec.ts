import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateCompanyDto } from '../src/companies/dto/update-company.dto.js';
import { UpdateJobDto } from '../src/jobs/dto/update-job.dto.js';

describe('Recruitment DTO Validation & Input Hardening [CM-015, CM-016]', () => {
  describe('UpdateCompanyDto', () => {
    it('accepts valid company update data and auto-trims whitespace', async () => {
      const dto = plainToInstance(UpdateCompanyDto, {
        name: '  Acme Technology Solutions  ',
        description: '  Enterprise enterprise SaaS and cloud solutions  ',
        website: 'https://acme.example.com',
        location: 'Ho Chi Minh City, Vietnam',
        taxCode: '0319876543',
      });

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.name).toBe('Acme Technology Solutions');
      expect(dto.description).toBe('Enterprise enterprise SaaS and cloud solutions');
    });

    it('rejects company name shorter than 2 characters or composed only of spaces', async () => {
      const dto = plainToInstance(UpdateCompanyDto, {
        name: '   A   ',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.property === 'name')).toBe(true);
    });

    it('rejects invalid tax code with fewer than 6 characters', async () => {
      const dto = plainToInstance(UpdateCompanyDto, {
        taxCode: '123',
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'taxCode')).toBe(true);
    });

    it('allows null values for optional company profile attributes', async () => {
      const dto = plainToInstance(UpdateCompanyDto, {
        description: null,
        website: null,
        location: null,
        taxCode: null,
      });

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });

  describe('UpdateJobDto', () => {
    it('accepts valid job update data with UUID category and valid work mode', async () => {
      const dto = plainToInstance(UpdateJobDto, {
        title: 'Senior Software Engineer',
        description: 'We are seeking an experienced full-stack developer with 3+ years experience.',
        workMode: 'HYBRID',
        categoryId: '11111111-1111-4111-8111-111111111111',
      });

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('rejects invalid work mode outside allowed enum values', async () => {
      const dto = plainToInstance(UpdateJobDto, {
        workMode: 'COWORKING_SPACE',
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'workMode')).toBe(true);
    });

    it('rejects non-UUID categoryId format', async () => {
      const dto = plainToInstance(UpdateJobDto, {
        categoryId: 'invalid-not-a-uuid',
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'categoryId')).toBe(true);
    });

    it('rejects job description shorter than 10 characters', async () => {
      const dto = plainToInstance(UpdateJobDto, {
        description: 'Short',
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'description')).toBe(true);
    });
  });
});
