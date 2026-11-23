import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  ApplicationStatus,
  VerificationStatus,
  InterviewStatus,
  JobStatus,
  NotificationType,
  UserRole,
  AccountStatus,
} from '../src/generated/prisma/enums.js';
import { ApplicationsService } from '../src/applications/applications.service.js';
import { InterviewsService } from '../src/interviews/interviews.service.js';
import { JobsService } from '../src/jobs/jobs.service.js';
import { CompaniesService } from '../src/companies/companies.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { NotificationsGateway } from '../src/notifications/notifications.gateway.js';
import { AdminService } from '../src/admin/admin.service.js';

describe('Recruitment & Notification Lifecycle Integration Suite (CM-096)', () => {
  let mockDb: any;
  let notificationsGateway: NotificationsGateway;
  let mockSessionService: any;
  let mockSocket: any;
  let applicationsService: ApplicationsService;
  let interviewsService: InterviewsService;
  let jobsService: JobsService;
  let companiesService: CompaniesService;
  let notificationsService: NotificationsService;
  let adminService: AdminService;

  const adminUser = {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'admin@careermatch.local',
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
  };

  const employerUser = {
    id: '00000000-0000-0000-0000-000000000002',
    email: 'employer@techcorp.local',
    role: UserRole.EMPLOYER,
    status: AccountStatus.ACTIVE,
  };

  const studentUser = {
    id: '00000000-0000-0000-0000-000000000003',
    email: 'student@university.local',
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
  };

  const companyId = '11111111-1111-1111-1111-111111111111';
  const jobId = '22222222-2222-2222-2222-222222222222';
  const applicationId = '33333333-3333-3333-3333-333333333333';
  const interviewId = '44444444-4444-4444-4444-444444444444';

  beforeEach(() => {
    mockSocket = {
      id: 'socket-1',
      data: { authorization: 'Bearer valid-token', user: studentUser },
      emit: vi.fn(),
      disconnect: vi.fn(),
    };

    mockSessionService = {
      me: vi.fn().mockResolvedValue(studentUser),
    };

    notificationsGateway = new NotificationsGateway(
      mockSessionService as any,
    );
    notificationsGateway.server = {
      in: vi.fn().mockReturnValue({
        fetchSockets: vi.fn().mockResolvedValue([mockSocket]),
      }),
    } as any;

    mockDb = {
      client: {
        user: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
          update: vi.fn(),
        },
        studentProfile: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'student-profile-1',
            userId: '00000000-0000-0000-0000-000000000003',
            name: 'Alice Student',
            headline: 'CS Senior',
          }),
        },
        employerProfile: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'employer-profile-1',
            userId: '00000000-0000-0000-0000-000000000002',
            companyId: '11111111-1111-1111-1111-111111111111',
            company: { id: '11111111-1111-1111-1111-111111111111', name: 'Tech Corp' },
          }),
        },
        authSession: {
          updateMany: vi.fn(),
        },
        company: {
          findUnique: vi.fn(),
          findUniqueOrThrow: vi.fn(),
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          count: vi.fn(),
        },
        job: {
          findUnique: vi.fn(),
          findUniqueOrThrow: vi.fn(),
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          count: vi.fn(),
        },
        application: {
          findUnique: vi.fn(),
          findUniqueOrThrow: vi.fn(),
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          count: vi.fn(),
        },
        applicationStatusHistory: {
          create: vi.fn(),
          findMany: vi.fn(),
        },
        interview: {
          findUnique: vi.fn(),
          findUniqueOrThrow: vi.fn().mockImplementation(() => mockDb.client.interview.findUnique()),
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          count: vi.fn(),
        },
        notification: {
          create: vi.fn(),
          findMany: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          delete: vi.fn(),
          count: vi.fn(),
        },
        auditLog: {
          create: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
        },
        report: {
          create: vi.fn(),
          findMany: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
          count: vi.fn(),
        },
        $transaction: vi.fn().mockImplementation(async (callback) => {
          return callback(mockDb.client);
        }),
      },
    };

    notificationsService = new NotificationsService(mockDb);
    applicationsService = new ApplicationsService(mockDb);
    interviewsService = new InterviewsService(mockDb);
    jobsService = new JobsService(mockDb);
    companiesService = new CompaniesService(mockDb);
    adminService = new AdminService(mockDb, notificationsService);
  });

  describe('Full Recruitment Lifecycle End-to-End', () => {
    it('executes: Company verify -> Job publish -> Apply -> Review -> Shortlist -> Interview -> Offer accept', async () => {
      // 1. Company verification
      const company = {
        id: companyId,
        name: 'Tech Corp',
        verificationStatus: VerificationStatus.PENDING,
        employers: [{ userId: employerUser.id }],
      };
      mockDb.client.company.findUnique.mockResolvedValue(company);
      mockDb.client.company.findUniqueOrThrow.mockResolvedValue({
        ...company,
        verificationStatus: VerificationStatus.VERIFIED,
      });
      mockDb.client.company.update.mockResolvedValue({
        ...company,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      const verifiedCompany = await companiesService.adminVerify(adminUser.id, companyId, {
        status: VerificationStatus.VERIFIED,
      });
      expect(verifiedCompany.verificationStatus).toBe(VerificationStatus.VERIFIED);

      // 2. Job creation & Admin moderation
      const job = {
        id: jobId,
        companyId,
        title: 'Fullstack Engineer',
        status: JobStatus.PENDING_APPROVAL,
        company: { id: companyId, name: 'Tech Corp', employers: [{ userId: employerUser.id }] },
      };
      mockDb.client.job.findUnique.mockResolvedValue(job);
      mockDb.client.job.findUniqueOrThrow.mockResolvedValue({
        ...job,
        status: JobStatus.PUBLISHED,
      });
      mockDb.client.job.update.mockResolvedValue({
        ...job,
        status: JobStatus.PUBLISHED,
      });

      const moderatedJob = await jobsService.adminModerate(adminUser.id, jobId, {
        status: JobStatus.PUBLISHED,
      });
      expect(moderatedJob.status).toBe(JobStatus.PUBLISHED);

      // Subsequent queries now see the job as PUBLISHED
      mockDb.client.job.findUnique.mockResolvedValue({
        ...job,
        status: JobStatus.PUBLISHED,
      });

      // 3. Student applies for published job
      mockDb.client.user.findUnique.mockResolvedValue({
        id: studentUser.id,
        student: { id: 'student-profile-1', name: 'Alice Student', headline: 'CS Senior' },
      });
      mockDb.client.application.create.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.SUBMITTED,
      });
      mockDb.client.company.findFirst.mockResolvedValue({
        employer: { userId: employerUser.id },
      });

      const app = await applicationsService.applyForJob(studentUser.id, jobId, {
        coverLetter: 'Passionate about engineering',
      });
      expect(app.status).toBe(ApplicationStatus.SUBMITTED);
      expect(mockDb.client.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ toStatus: ApplicationStatus.SUBMITTED }),
      });

      // 4. Employer reviews candidate application
      mockDb.client.application.findUnique.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.SUBMITTED,
        job: { companyId },
      });
      mockDb.client.application.findUniqueOrThrow.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.REVIEWING,
        job: { companyId },
      });
      mockDb.client.application.update.mockResolvedValue({
        id: applicationId,
        status: ApplicationStatus.REVIEWING,
      });

      const reviewingApp = await applicationsService.reviewApplication(
        employerUser.id,
        applicationId,
        { note: 'Strong background' },
      );
      expect(reviewingApp.status).toBe(ApplicationStatus.REVIEWING);

      // 5. Employer shortlists candidate
      mockDb.client.application.findUnique.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.REVIEWING,
        student: { userId: studentUser.id },
        job: { id: jobId, companyId, title: 'Fullstack Engineer', company: { name: 'Tech Corp' } },
      });
      mockDb.client.application.findUniqueOrThrow.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.SHORTLISTED,
        student: { userId: studentUser.id },
        job: { id: jobId, companyId, title: 'Fullstack Engineer', company: { name: 'Tech Corp' } },
      });
      mockDb.client.application.update.mockResolvedValue({
        id: applicationId,
        status: ApplicationStatus.SHORTLISTED,
      });

      const shortlistedApp = await applicationsService.shortlistApplication(
        employerUser.id,
        applicationId,
        { note: 'Selected for interview' },
      );
      expect(shortlistedApp.status).toBe(ApplicationStatus.SHORTLISTED);

      // 6. Employer proposes interview
      mockDb.client.application.findUnique.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.SHORTLISTED,
        student: { userId: studentUser.id },
        job: { id: jobId, companyId, title: 'Fullstack Engineer', company: { name: 'Tech Corp' } },
      });
      const scheduledAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
      mockDb.client.interview.create.mockResolvedValue({
        id: interviewId,
        applicationId,
        status: InterviewStatus.PROPOSED,
        scheduledAt: new Date(scheduledAt),
      });

      const scheduledInterview = await interviewsService.scheduleInterview(
        employerUser.id,
        applicationId,
        {
          scheduledAt,
          durationMin: 45,
          meetingUrl: 'https://meet.google.com/xyz',
        },
      );
      expect(scheduledInterview.status).toBe(InterviewStatus.PROPOSED);

      // 7. Student accepts interview invitation
      mockDb.client.interview.findUnique.mockResolvedValue({
        id: interviewId,
        applicationId,
        status: InterviewStatus.PROPOSED,
        application: {
          id: applicationId,
          studentId: studentUser.id,
          student: { fullName: 'Alice Student', userId: studentUser.id },
          job: { title: 'Fullstack Engineer', company: { name: 'Tech Corp', employers: [{ userId: employerUser.id }] } },
        },
      });
      mockDb.client.interview.findUniqueOrThrow.mockResolvedValue({
        id: interviewId,
        applicationId,
        status: InterviewStatus.ACCEPTED,
        application: {
          id: applicationId,
          studentId: studentUser.id,
          student: { fullName: 'Alice Student', userId: studentUser.id },
          job: { title: 'Fullstack Engineer', company: { name: 'Tech Corp', employers: [{ userId: employerUser.id }] } },
        },
      });
      mockDb.client.interview.update.mockResolvedValue({
        id: interviewId,
        status: InterviewStatus.ACCEPTED,
      });

      const acceptedInterview = await interviewsService.acceptInterview(
        studentUser.id,
        interviewId,
      );
      expect(acceptedInterview.status).toBe(InterviewStatus.ACCEPTED);

      // 8. Employer extends final hiring offer (ACCEPTED)
      mockDb.client.application.findUnique.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.INTERVIEW,
        student: { userId: studentUser.id },
        job: { id: jobId, companyId, title: 'Fullstack Engineer', company: { name: 'Tech Corp' } },
      });
      mockDb.client.application.findUniqueOrThrow.mockResolvedValue({
        id: applicationId,
        jobId,
        studentId: studentUser.id,
        status: ApplicationStatus.ACCEPTED,
        student: { userId: studentUser.id },
        job: { id: jobId, companyId, title: 'Fullstack Engineer', company: { name: 'Tech Corp' } },
      });
      mockDb.client.application.update.mockResolvedValue({
        id: applicationId,
        status: ApplicationStatus.ACCEPTED,
      });

      const hiredApp = await applicationsService.acceptApplication(
        employerUser.id,
        applicationId,
        { note: 'Welcome to the team!' },
      );
      expect(hiredApp.status).toBe(ApplicationStatus.ACCEPTED);
      expect(mockDb.client.interview.updateMany).toHaveBeenCalledWith({
        where: { applicationId, status: { in: [InterviewStatus.PROPOSED, InterviewStatus.ACCEPTED] } },
        data: expect.objectContaining({ status: InterviewStatus.COMPLETED }),
      });
    });
  });

  describe('Realtime Notification Delivery Verification', () => {
    it('creates notification and broadcasts socket event with unread counter', async () => {
      const mockCreated = {
        id: 'notif-100',
        userId: studentUser.id,
        type: NotificationType.APPLICATION_SHORTLISTED,
        title: 'You are Shortlisted!',
        body: 'Tech Corp has shortlisted your profile',
        readAt: null,
      };
      mockDb.client.notification.create.mockResolvedValue(mockCreated);
      mockDb.client.notification.count.mockResolvedValue(3);

      const notif = await notificationsService.createNotification({
        userId: studentUser.id,
        type: NotificationType.APPLICATION_SHORTLISTED,
        title: 'You are Shortlisted!',
        body: 'Tech Corp has shortlisted your profile',
      });

      expect(notif.id).toBe('notif-100');
      await notificationsGateway.deliverCommitted(studentUser.id, 'created', mockCreated, 3);
      expect(mockSocket.emit).toHaveBeenCalledWith('notification:new', mockCreated);
      expect(mockSocket.emit).toHaveBeenCalledWith('notification:unread-count', { unreadCount: 3 });
    });

    it('marks notification read and dispatches realtime update to client', async () => {
      const existingNotif = {
        id: 'notif-100',
        userId: studentUser.id,
        readAt: null,
      };
      mockDb.client.notification.findUnique.mockResolvedValue(existingNotif);
      mockDb.client.notification.updateMany.mockResolvedValue({ count: 1 });
      mockDb.client.notification.count.mockResolvedValue(2);

      await notificationsService.markAsRead(studentUser.id, 'notif-100');
      await notificationsGateway.deliverCommitted(studentUser.id, 'read', { id: 'notif-100' }, 2);

      expect(mockSocket.emit).toHaveBeenCalledWith('notification:read', {
        id: 'notif-100',
        unreadCount: 2,
      });
      expect(mockSocket.emit).toHaveBeenCalledWith('notification:unread-count', { unreadCount: 2 });
    });
  });

  describe('Admin Operations & Dashboard Metric Verification', () => {
    it('locks user account, revokes sessions, and aggregates dashboard metrics', async () => {
      // 1. Admin locks abusive user
      mockDb.client.user.findUnique.mockResolvedValue({
        id: studentUser.id,
        role: UserRole.STUDENT,
        status: AccountStatus.ACTIVE,
      });
      mockDb.client.user.update.mockResolvedValue({
        id: studentUser.id,
        status: AccountStatus.SUSPENDED,
      });

      const updated = await adminService.updateUserStatus(adminUser.id, studentUser.id, {
        status: AccountStatus.SUSPENDED,
        reason: 'Violated recruitment conduct',
      });
      expect(updated.status).toBe(AccountStatus.SUSPENDED);
      expect(mockDb.client.authSession.updateMany).toHaveBeenCalledWith({
        where: { userId: studentUser.id, revokedAt: null },
        data: { revokedAt: expect.any(Date), revocationReason: 'Violated recruitment conduct' },
      });

      // 2. Admin dashboard metrics query
      mockDb.client.user.count.mockResolvedValue(50);
      mockDb.client.company.count.mockResolvedValue(10);
      mockDb.client.job.count.mockResolvedValue(20);
      mockDb.client.application.count.mockResolvedValue(30);
      mockDb.client.report.count.mockResolvedValue(5);
      mockDb.client.auditLog.findMany.mockResolvedValue([]);

      const metrics = await adminService.getDashboardMetrics();
      expect(metrics.users.total).toBe(50);
      expect(metrics.companies.total).toBe(10);
      expect(metrics.jobs.total).toBe(20);
      expect(metrics.applications.total).toBe(30);
      expect(metrics.reports.total).toBe(5);
    });
  });
});
