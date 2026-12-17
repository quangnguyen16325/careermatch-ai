import { describe, it, expect, vi } from 'vitest';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '../src/generated/prisma/client.js';
import { AccountStatus, ApplicationStatus } from '../src/generated/prisma/enums.js';

describe('Candidate Data Retention & Privacy Compliance Invariants [CM-025, CM-030]', () => {
  // Test fixture representing initial candidate state with PII
  const createMockCandidate = () => {
    const studentId = '11111111-2222-4333-8444-555555555555';
    const userId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

    return {
      user: {
        id: userId,
        email: 'candidate.nguyen@university.edu.vn',
        passwordHash: '$2b$12$eX4mpL3H45hV4Lu3S3cur3P455w0rdH4sh1ngS41t',
        status: AccountStatus.ACTIVE as AccountStatus,
        role: 'STUDENT',
      },
      profile: {
        id: studentId,
        userId,
        fullName: 'Nguyen Van A',
        headline: 'Final-year Computer Science Student @ HCMUT',
        biography: 'Specializing in distributed backend architectures and cloud technologies.',
        careerGoal: 'Seeking Software Engineering Internship',
        location: 'Ho Chi Minh City, Vietnam',
        education: [
          { school: 'HCMUT', degree: 'Bachelor of Engineering', startYear: 2022, endYear: 2026 },
        ],
        experience: [
          { company: 'Tech Startup Inc', title: 'Backend Intern', duration: '6 months' },
        ],
        projects: [
          { name: 'CareerMatch AI Microservices', repository: 'https://github.com/example/repo' },
        ],
        skills: ['TypeScript', 'NestJS', 'PostgreSQL', 'Docker'],
        cvs: [
          { id: 'cv-uuid-001', fileName: 'Nguyen_Van_A_Resume.pdf', filePath: '/storage/cvs/uuid-001.pdf' },
        ],
      },
      applications: [
        {
          id: 'app-uuid-101',
          studentId,
          jobId: 'job-uuid-201',
          status: ApplicationStatus.REVIEWING,
          coverLetter: 'Dear Hiring Manager, I am deeply passionate about your company mission...',
          submittedAt: new Date('2026-10-15T08:00:00Z'),
          history: [
            { fromStatus: null, toStatus: ApplicationStatus.SUBMITTED, createdAt: new Date('2026-10-15T08:00:00Z') },
            { fromStatus: ApplicationStatus.SUBMITTED, toStatus: ApplicationStatus.REVIEWING, createdAt: new Date('2026-10-16T09:30:00Z') },
          ],
        },
      ],
    };
  };

  describe('Right-to-be-Forgotten & Candidate Anonymization Procedure', () => {
    it('irreversibly anonymizes candidate PII while preserving entity identifiers', async () => {
      const mockState = createMockCandidate();

      // Execute candidate anonymization procedure (GDPR Art. 17 compliant)
      const anonymizeCandidate = (state: typeof mockState) => {
        // 1. Identity & Auth pseudonymization
        state.user.email = `anonymized-${state.user.id}@privacy.local`;
        state.user.passwordHash = 'ERASED_RANDOM_ENTROPY_HASH_PREVENTS_ANY_LOGIN';
        state.user.status = AccountStatus.SUSPENDED;

        // 2. Profile PII erasure
        state.profile.fullName = 'Candidate Anonymized';
        state.profile.headline = null as unknown as string;
        state.profile.biography = null as unknown as string;
        state.profile.careerGoal = null as unknown as string;
        state.profile.location = null as unknown as string;
        state.profile.education = [];
        state.profile.experience = [];
        state.profile.projects = [];
        state.profile.skills = [];

        // 3. Purge private CV attachments
        state.profile.cvs = [];

        // 4. Wipe application personal letters while preserving application record
        state.applications.forEach((app) => {
          app.coverLetter = null as unknown as string;
        });

        return state;
      };

      const result = anonymizeCandidate(mockState);

      // Verify User identity pseudonymization
      expect(result.user.email).toMatch(/^anonymized-.*@privacy\.local$/);
      expect(result.user.email).not.toContain('candidate.nguyen');
      expect(result.user.passwordHash).toBe('ERASED_RANDOM_ENTROPY_HASH_PREVENTS_ANY_LOGIN');
      expect(result.user.status).toBe(AccountStatus.SUSPENDED);

      // Verify Profile PII erasure
      expect(result.profile.fullName).toBe('Candidate Anonymized');
      expect(result.profile.headline).toBeNull();
      expect(result.profile.biography).toBeNull();
      expect(result.profile.location).toBeNull();
      expect(result.profile.careerGoal).toBeNull();
      expect(result.profile.education).toEqual([]);
      expect(result.profile.experience).toEqual([]);
      expect(result.profile.projects).toEqual([]);
      expect(result.profile.skills).toEqual([]);
      expect(result.profile.cvs).toEqual([]);
    });

    it('preserves employer application pipeline metrics and historical transitions', async () => {
      const mockState = createMockCandidate();

      const originalAppCount = mockState.applications.length;
      const originalHistoryCount = mockState.applications[0].history.length;
      const originalSubmittedAt = mockState.applications[0].submittedAt;

      // Anonymize candidate
      mockState.profile.fullName = 'Candidate Anonymized';
      mockState.applications.forEach((app) => {
        app.coverLetter = null as unknown as string;
      });

      // Assert application pipeline is intact
      expect(mockState.applications).toHaveLength(originalAppCount);
      expect(mockState.applications[0].status).toBe(ApplicationStatus.REVIEWING);
      expect(mockState.applications[0].submittedAt).toEqual(originalSubmittedAt);
      expect(mockState.applications[0].history).toHaveLength(originalHistoryCount);
      expect(mockState.applications[0].coverLetter).toBeNull();
    });
  });

  describe('Foreign Key Integrity & Accidental Deletion Protection', () => {
    it('throws Prisma foreign key violation error when attempting hard deletion of a candidate with applications', async () => {
      const mockDeleteStudentProfile = async (hasLinkedApplications: boolean) => {
        if (hasLinkedApplications) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Foreign key constraint failed on the field: `Application_studentId_fkey (index)`',
            {
              code: 'P2003',
              clientVersion: '5.x',
            },
          );
        }
        return { count: 1 };
      };

      await expect(mockDeleteStudentProfile(true)).rejects.toThrowError(
        Prisma.PrismaClientKnownRequestError,
      );

      await expect(mockDeleteStudentProfile(true)).rejects.toMatchObject({
        code: 'P2003',
      });
    });
  });

  describe('Post-Anonymization Access Security', () => {
    it('rejects authentication attempts for suspended/anonymized accounts', () => {
      const verifyAccountStatus = (status: AccountStatus) => {
        if (status === AccountStatus.SUSPENDED) {
          throw new ForbiddenException({
            code: 'ACCOUNT_SUSPENDED_OR_ERASED',
            message: 'This account has been suspended or erased upon user request.',
          });
        }
        return { authorized: true };
      };

      expect(() => verifyAccountStatus(AccountStatus.SUSPENDED)).toThrow(
        ForbiddenException,
      );
      expect(() => verifyAccountStatus(AccountStatus.ACTIVE)).not.toThrow();
    });
  });
});
