import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateJobDto } from '../src/jobs/dto/create-job.dto.js';
import { ApplyJobDto } from '../src/applications/dto/apply-job.dto.js';
import { ScheduleInterviewDto } from '../src/interviews/dto/schedule-interview.dto.js';

describe('Recruitment Input Sanitization & Payload Boundary Invariants [CM-016, CM-025, CM-030]', () => {
  describe('CreateJobDto Payload Boundaries & Unicode Sanitization', () => {
    it('accepts valid job payloads with Vietnamese diacritics and auto-trims whitespace', async () => {
      const payload = {
        title: '  Kỹ sư Lập trình Backend Cao cấp (NestJS & PostgreSQL)  ',
        description: '  Tuyển dụng kỹ sư phát triển hệ thống microservices hiệu năng cao, phân tán và chịu tải lớn.  ',
        location: '  Tòa nhà Innovation, Quận 1, TP. Hồ Chí Minh  ',
        workMode: 'HYBRID',
        categoryId: '11111111-1111-4111-8111-111111111111',
      };

      const dto = plainToInstance(CreateJobDto, payload);
      const errors = await validate(dto);

      expect(errors).toHaveLength(0);
      expect(dto.title).toBe('Kỹ sư Lập trình Backend Cao cấp (NestJS & PostgreSQL)');
      expect(dto.description).toBe(
        'Tuyển dụng kỹ sư phát triển hệ thống microservices hiệu năng cao, phân tán và chịu tải lớn.',
      );
      expect(dto.location).toBe('Tòa nhà Innovation, Quận 1, TP. Hồ Chí Minh');
    });

    it('rejects titles that fall outside the [3, 255] character range', async () => {
      const shortDto = plainToInstance(CreateJobDto, {
        title: 'Go', // Length < 3
        description: 'Valid job description with sufficient length over ten characters.',
      });
      const shortErrors = await validate(shortDto);
      expect(shortErrors.some((e) => e.property === 'title')).toBe(true);

      const longDto = plainToInstance(CreateJobDto, {
        title: 'A'.repeat(256), // Length > 255
        description: 'Valid job description with sufficient length over ten characters.',
      });
      const longErrors = await validate(longDto);
      expect(longErrors.some((e) => e.property === 'title')).toBe(true);
    });

    it('rejects descriptions shorter than 10 or longer than 10000 characters', async () => {
      const shortDto = plainToInstance(CreateJobDto, {
        title: 'Backend Engineer',
        description: 'Too short', // Length = 9
      });
      const shortErrors = await validate(shortDto);
      expect(shortErrors.some((e) => e.property === 'description')).toBe(true);

      const longDto = plainToInstance(CreateJobDto, {
        title: 'Backend Engineer',
        description: 'A'.repeat(10001),
      });
      const longErrors = await validate(longDto);
      expect(longErrors.some((e) => e.property === 'description')).toBe(true);
    });

    it('rejects invalid workMode values', async () => {
      const invalidDto = plainToInstance(CreateJobDto, {
        title: 'Backend Engineer',
        description: 'Standard comprehensive job description text.',
        workMode: 'ANYWHERE_IN_SPACE', // Not in ['ONSITE', 'HYBRID', 'REMOTE']
      });

      const errors = await validate(invalidDto);
      expect(errors.some((e) => e.property === 'workMode')).toBe(true);
    });

    it('rejects malformed non-UUID categoryId', async () => {
      const malformedDto = plainToInstance(CreateJobDto, {
        title: 'Backend Engineer',
        description: 'Standard comprehensive job description text.',
        categoryId: 'not-a-valid-uuid-format',
      });

      const errors = await validate(malformedDto);
      expect(errors.some((e) => e.property === 'categoryId')).toBe(true);
    });
  });

  describe('ApplyJobDto Boundary Validation', () => {
    it('accepts valid application payload and trims coverLetter', async () => {
      const dto = plainToInstance(ApplyJobDto, {
        jobId: '11111111-1111-4111-8111-111111111111',
        coverLetter: '   Tôi rất vinh dự khi được ứng tuyển vào vị trí này.   ',
      });

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.coverLetter).toBe('Tôi rất vinh dự khi được ứng tuyển vào vị trí này.');
    });

    it('rejects cover letters exceeding the 5000 character maximum limit', async () => {
      const dto = plainToInstance(ApplyJobDto, {
        jobId: '11111111-1111-4111-8111-111111111111',
        coverLetter: 'A'.repeat(5001),
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'coverLetter')).toBe(true);
    });

    it('rejects invalid non-UUID jobId in application', async () => {
      const dto = plainToInstance(ApplyJobDto, {
        jobId: 'invalid-job-uuid-1234',
        coverLetter: 'Short cover letter.',
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'jobId')).toBe(true);
    });
  });

  describe('ScheduleInterviewDto Duration & Meeting URL Boundaries', () => {
    it('accepts interview schedules within the 15 to 180 minute duration boundary', async () => {
      const dto15 = plainToInstance(ScheduleInterviewDto, {
        scheduledAt: '2026-12-01T10:00:00.000Z',
        durationMin: 15,
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
      });
      const errors15 = await validate(dto15);
      expect(errors15).toHaveLength(0);

      const dto180 = plainToInstance(ScheduleInterviewDto, {
        scheduledAt: '2026-12-01T10:00:00.000Z',
        durationMin: 180,
        meetingUrl: 'https://zoom.us/j/1234567890',
      });
      const errors180 = await validate(dto180);
      expect(errors180).toHaveLength(0);
    });

    it('rejects interview durations strictly below 15 or above 180 minutes', async () => {
      const tooShortDto = plainToInstance(ScheduleInterviewDto, {
        scheduledAt: '2026-12-01T10:00:00.000Z',
        durationMin: 14,
      });
      const shortErrors = await validate(tooShortDto);
      expect(shortErrors.some((e) => e.property === 'durationMin')).toBe(true);

      const tooLongDto = plainToInstance(ScheduleInterviewDto, {
        scheduledAt: '2026-12-01T10:00:00.000Z',
        durationMin: 181,
      });
      const longErrors = await validate(tooLongDto);
      expect(longErrors.some((e) => e.property === 'durationMin')).toBe(true);
    });

    it('rejects malformed meetingUrl and invalid ISO timestamp', async () => {
      const malformedDto = plainToInstance(ScheduleInterviewDto, {
        scheduledAt: 'not-a-valid-date-string',
        durationMin: 45,
        meetingUrl: 'not_a_valid_http_url',
      });

      const errors = await validate(malformedDto);
      expect(errors.some((e) => e.property === 'scheduledAt')).toBe(true);
      expect(errors.some((e) => e.property === 'meetingUrl')).toBe(true);
    });
  });
});
