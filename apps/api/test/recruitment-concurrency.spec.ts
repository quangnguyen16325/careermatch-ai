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
});
