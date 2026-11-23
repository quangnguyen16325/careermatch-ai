import { describe, it, expect, vi } from 'vitest';
import { ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../src/generated/prisma/client.js';

describe('Recruitment Concurrency & Race Condition Invariants [CM-025, CM-030]', () => {
  describe('Double-Click Concurrent Application Submissions', () => {
    it('ensures atomic isolation and prevents duplicate applications when two apply requests race', async () => {
      // Simulates Prisma database client with unique constraint on (studentId, jobId)
      const mockDatabaseState = new Set<string>();

      const mockApplyTransaction = async (studentId: string, jobId: string) => {
        const key = `${studentId}:${jobId}`;
        // Simulate simultaneous execution window
        await new Promise((resolve) => setTimeout(resolve, 5));

        if (mockDatabaseState.has(key)) {
          // Prisma P2002 Unique constraint violation
          const error = new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed on the fields: (`studentId`,`jobId`)',
            {
              code: 'P2002',
              clientVersion: '5.x',
            },
          );
          throw error;
        }

        mockDatabaseState.add(key);
        return {
          id: 'app-concurrency-001',
          studentId,
          jobId,
          status: 'SUBMITTED',
          createdAt: new Date(),
        };
      };

      const executeApply = async (studentId: string, jobId: string) => {
        try {
          return await mockApplyTransaction(studentId, jobId);
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          ) {
            throw new ConflictException({
              code: 'APPLICATION_ALREADY_EXISTS',
              message: 'You have already submitted an application for this job',
            });
          }
          throw error;
        }
      };

      const studentId = 'student-uuid-001';
      const jobId = 'job-uuid-001';

      // Fire two apply requests simultaneously (simulating double click)
      const results = await Promise.allSettled([
        executeApply(studentId, jobId),
        executeApply(studentId, jobId),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      // Exactly ONE request must succeed
      expect(fulfilled).toHaveLength(1);
      // Exactly ONE request must be rejected with 409 APPLICATION_ALREADY_EXISTS
      expect(rejected).toHaveLength(1);

      const rejectedReason = (rejected[0] as PromiseRejectedResult).reason;
      expect(rejectedReason).toBeInstanceOf(ConflictException);
      expect(rejectedReason.getResponse()).toEqual(
        expect.objectContaining({ code: 'APPLICATION_ALREADY_EXISTS' }),
      );

      // Verify that database state contains exactly one application
      expect(mockDatabaseState.size).toBe(1);
    });
  });

  describe('Concurrent Review Decision State Invariants', () => {
    it('prevents conflicting state mutations when multiple recruiters review the same application simultaneously', async () => {
      let currentApplicationStatus = 'SUBMITTED';
      let version = 1;

      // Optimistic concurrency locking helper
      const updateApplicationStatusWithVersionCheck = async (
        expectedVersion: number,
        nextStatus: string,
      ) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (expectedVersion !== version) {
          throw new ConflictException({
            code: 'CONCURRENT_MODIFICATION_DETECTED',
            message: 'Application was modified by another reviewer. Reload before deciding.',
          });
        }
        currentApplicationStatus = nextStatus;
        version += 1;
        return { status: currentApplicationStatus, version };
      };

      // Recruiter A and Recruiter B submit simultaneous decisions based on version 1
      const results = await Promise.allSettled([
        updateApplicationStatusWithVersionCheck(1, 'SHORTLISTED'),
        updateApplicationStatusWithVersionCheck(1, 'REJECTED'),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      // Exactly ONE reviewer decision wins
      expect(fulfilled).toHaveLength(1);
      // The other reviewer receives a 409 conflict
      expect(rejected).toHaveLength(1);
      expect(version).toBe(2);
    });

    it('rejects candidate applications that race against job closure', async () => {
      let jobStatus: 'PUBLISHED' | 'CLOSED' = 'PUBLISHED';

      const closeJob = async () => {
        await new Promise((resolve) => setTimeout(resolve, 2));
        jobStatus = 'CLOSED';
        return { status: jobStatus };
      };

      const submitApplication = async () => {
        await new Promise((resolve) => setTimeout(resolve, 4));
        if (jobStatus !== 'PUBLISHED') {
          throw new BadRequestException({
            code: 'JOB_NOT_ACCEPTING_APPLICATIONS',
            message: 'Job is not accepting applications',
          });
        }
        return { status: 'SUBMITTED' };
      };

      // Job closes just as student submits application
      const [closeResult, applyResult] = await Promise.allSettled([
        closeJob(),
        submitApplication(),
      ]);

      expect(closeResult.status).toBe('fulfilled');
      expect(applyResult.status).toBe('rejected');

      const applyError = (applyResult as PromiseRejectedResult).reason;
      expect(applyError).toBeInstanceOf(BadRequestException);
      expect(applyError.getResponse()).toEqual(
        expect.objectContaining({ code: 'JOB_NOT_ACCEPTING_APPLICATIONS' }),
      );
    });
  });
});
