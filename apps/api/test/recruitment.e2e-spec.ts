import {
  BadRequestException,
  ForbiddenException,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { SessionService } from '../src/auth/session.service.js';
import { AdminJobsController } from '../src/jobs/admin-jobs.controller.js';
import { AdminCompaniesController } from '../src/companies/admin-companies.controller.js';
import { ApplicationsController } from '../src/applications/applications.controller.js';
import { JobApplyController } from '../src/applications/job-apply.controller.js';
import { ApplicationInterviewsController, InterviewsController } from '../src/interviews/interviews.controller.js';
import { JobsService } from '../src/jobs/jobs.service.js';
import { CompaniesService } from '../src/companies/companies.service.js';
import { ApplicationsService } from '../src/applications/applications.service.js';
import { InterviewsService } from '../src/interviews/interviews.service.js';
import {
  AccountStatus,
  ApplicationStatus,
  InterviewStatus,
  JobStatus,
  UserRole,
  VerificationStatus,
} from '../src/generated/prisma/enums.js';

describe('Recruitment Workflow & Access Control E2E Contract (CM-096)', () => {
  let app: INestApplication<App>;
  const me = vi.fn();

  const jobsService = {
    adminModerate: vi.fn(),
    adminFindAll: vi.fn(),
  };

  const companiesService = {
    adminVerify: vi.fn(),
    adminFindAll: vi.fn(),
  };

  const applicationsService = {
    applyForJob: vi.fn(),
    withdrawApplication: vi.fn(),
    shortlistApplication: vi.fn(),
    reviewApplication: vi.fn(),
    recordHiringOutcome: vi.fn(),
    getMyApplications: vi.fn(),
    getEmployerApplications: vi.fn(),
  };

  const interviewsService = {
    scheduleInterview: vi.fn(),
    acceptInterview: vi.fn(),
    declineInterview: vi.fn(),
    cancelInterview: vi.fn(),
    getInterviewById: vi.fn(),
    getInterviewsByApplication: vi.fn(),
  };

  const adminUser = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@careermatch.local',
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
  };

  const employerUser = {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'employer@careermatch.local',
    role: UserRole.EMPLOYER,
    status: AccountStatus.ACTIVE,
  };

  const studentUser = {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'student@careermatch.local',
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
  };

  const companyId = '11111111-1111-4111-8111-111111111111';
  const jobId = '22222222-2222-4222-8222-222222222222';
  const applicationId = '33333333-3333-4333-8333-333333333333';
  const interviewId = '44444444-4444-4444-8444-444444444444';

  beforeEach(async () => {
    me.mockReset().mockImplementation(async (token: string) => {
      if (token === 'Bearer student') return studentUser;
      if (token === 'Bearer employer') return employerUser;
      if (token === 'Bearer admin') return adminUser;
      throw new UnauthorizedException({ code: 'AUTHENTICATION_REQUIRED' });
    });

    const module = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [
        AdminJobsController,
        AdminCompaniesController,
        ApplicationsController,
        JobApplyController,
        ApplicationInterviewsController,
        InterviewsController,
      ],
      providers: [
        { provide: JobsService, useValue: jobsService },
        { provide: CompaniesService, useValue: companiesService },
        { provide: ApplicationsService, useValue: applicationsService },
        { provide: InterviewsService, useValue: interviewsService },
      ],
    })
      .overrideProvider(SessionService)
      .useValue({ me })
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  describe('Company Verification and Job Moderation', () => {
    it('allows ADMIN to verify company profile', async () => {
      companiesService.adminVerify.mockResolvedValueOnce({
        id: companyId,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/companies/${companyId}/verify`)
        .set('Authorization', 'Bearer admin')
        .send({ status: VerificationStatus.VERIFIED })
        .expect(200);

      expect(res.body.verificationStatus).toBe(VerificationStatus.VERIFIED);
      expect(companiesService.adminVerify).toHaveBeenCalledWith(
        adminUser.id,
        companyId,
        { status: VerificationStatus.VERIFIED },
      );
    });

    it('rejects STUDENT from verifying company', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/companies/${companyId}/verify`)
        .set('Authorization', 'Bearer student')
        .send({ status: VerificationStatus.VERIFIED })
        .expect(403);
    });

    it('allows ADMIN to approve pending job', async () => {
      jobsService.adminModerate.mockResolvedValueOnce({
        id: jobId,
        status: JobStatus.PUBLISHED,
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/jobs/${jobId}/moderate`)
        .set('Authorization', 'Bearer admin')
        .send({ status: JobStatus.PUBLISHED })
        .expect(200);

      expect(res.body.status).toBe(JobStatus.PUBLISHED);
      expect(jobsService.adminModerate).toHaveBeenCalledWith(
        adminUser.id,
        jobId,
        { status: JobStatus.PUBLISHED },
      );
    });
  });

  describe('Application Lifecycle Transitions', () => {
    it('allows STUDENT to apply for a published job', async () => {
      applicationsService.applyForJob.mockResolvedValueOnce({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.SUBMITTED,
      });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/jobs/${jobId}/apply`)
        .set('Authorization', 'Bearer student')
        .send({ coverLetter: 'I am excited to apply!' })
        .expect(201);

      expect(res.body.status).toBe(ApplicationStatus.SUBMITTED);
      expect(applicationsService.applyForJob).toHaveBeenCalledWith(
        studentUser.id,
        jobId,
        { coverLetter: 'I am excited to apply!' },
      );
    });

    it('rejects EMPLOYER from applying to a job', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/jobs/${jobId}/apply`)
        .set('Authorization', 'Bearer employer')
        .send({ coverLetter: 'Employer applying' })
        .expect(403);
    });

    it('allows EMPLOYER to shortlist applicant', async () => {
      applicationsService.shortlistApplication.mockResolvedValueOnce({
        id: applicationId,
        status: ApplicationStatus.SHORTLISTED,
      });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/applications/${applicationId}/shortlist`)
        .set('Authorization', 'Bearer employer')
        .send({ note: 'Strong candidate' })
        .expect(200);

      expect(res.body.status).toBe(ApplicationStatus.SHORTLISTED);
      expect(applicationsService.shortlistApplication).toHaveBeenCalledWith(
        employerUser.id,
        applicationId,
        { note: 'Strong candidate' },
        UserRole.EMPLOYER,
      );
    });

    it('allows STUDENT to withdraw application', async () => {
      applicationsService.withdrawApplication.mockResolvedValueOnce({
        id: applicationId,
        status: ApplicationStatus.WITHDRAWN,
      });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/applications/${applicationId}/withdraw`)
        .set('Authorization', 'Bearer student')
        .send({ reason: 'Accepted another offer' })
        .expect(200);

      expect(res.body.status).toBe(ApplicationStatus.WITHDRAWN);
      expect(applicationsService.withdrawApplication).toHaveBeenCalledWith(
        studentUser.id,
        applicationId,
        { reason: 'Accepted another offer' },
      );
    });
  });

  describe('Interview Lifecycle Transitions', () => {
    it('allows EMPLOYER to propose an interview', async () => {
      const scheduledAt = new Date(Date.now() + 86400000).toISOString();
      interviewsService.scheduleInterview.mockResolvedValueOnce({
        id: interviewId,
        applicationId,
        scheduledAt,
        status: InterviewStatus.PROPOSED,
      });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/applications/${applicationId}/interviews`)
        .set('Authorization', 'Bearer employer')
        .send({
          scheduledAt,
          durationMin: 45,
          location: 'Danang Office',
        })
        .expect(201);

      expect(res.body.status).toBe(InterviewStatus.PROPOSED);
      expect(interviewsService.scheduleInterview).toHaveBeenCalledWith(
        employerUser.id,
        applicationId,
        expect.objectContaining({ scheduledAt, durationMin: 45, location: 'Danang Office' }),
        UserRole.EMPLOYER,
      );
    });

    it('allows STUDENT to accept an interview', async () => {
      interviewsService.acceptInterview.mockResolvedValueOnce({
        id: interviewId,
        status: InterviewStatus.ACCEPTED,
      });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/interviews/${interviewId}/accept`)
        .set('Authorization', 'Bearer student')
        .expect(200);

      expect(res.body.status).toBe(InterviewStatus.ACCEPTED);
      expect(interviewsService.acceptInterview).toHaveBeenCalledWith(
        studentUser.id,
        interviewId,
      );
    });
  });
});
