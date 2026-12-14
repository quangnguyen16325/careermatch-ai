import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { StartupsService } from './startups.service.js';

function makeService(overrides?: {
  activeProjectCount?: number;
  provider?: string;
}) {
  const studentProfile = {
    id: 'student-founder',
    userId: 'user-founder',
    fullName: 'Alice Founder',
    headline: 'CS Senior',
    biography: null,
    careerGoal: 'Build EdTech startup',
    location: 'Da Nang',
    experience: [],
    projects: [],
    user: { id: 'user-founder', email: 'alice@example.edu' },
    skills: [{ skill: { id: 's-ts', name: 'TypeScript' } }],
  };

  const db = {
    client: {
      studentProfile: {
        findUnique: vi.fn().mockResolvedValue(studentProfile),
      },
      startupProject: {
        count: vi.fn().mockResolvedValue(overrides?.activeProjectCount ?? 0),
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'proj-1',
            founderStudentId: 'student-founder',
            title: 'Campus FoodShare',
            tagline: 'Reduce campus food waste',
            description: 'Platform connecting students with surplus meals.',
            domain: 'Sustainability',
            stage: 'MVP',
            status: 'RECRUITING',
            commitmentHoursPerWeek: 10,
            workMode: 'HYBRID',
            contactChannel: 'discord:alice#0001',
            createdAt: new Date('2026-12-10T00:00:00.000Z'),
            roles: [
              {
                id: 'role-1',
                title: 'Backend Co-founder',
                description: 'Build NestJS APIs',
                slots: 1,
                skills: [
                  {
                    skillId: 's-ts',
                    required: true,
                    skill: { id: 's-ts', name: 'TypeScript' },
                  },
                ],
              },
            ],
            requests: [
              {
                id: 'req-pending',
                roleId: 'role-1',
                role: { id: 'role-1', title: 'Backend Co-founder' },
                direction: 'APPLICATION',
                status: 'PENDING',
                message: 'Excited to join!',
                cvId: 'cv-1',
                matchScore: 88,
                matchedSkills: ['TypeScript'],
                missingSkills: [],
                createdAt: new Date('2026-12-11T00:00:00.000Z'),
                student: {
                  id: 'student-bob',
                  fullName: 'Bob Dev',
                  headline: 'Backend Student',
                  location: 'Da Nang',
                  user: { email: 'bob@example.edu' },
                },
              },
              {
                id: 'req-accepted',
                roleId: 'role-1',
                role: { id: 'role-1', title: 'Backend Co-founder' },
                direction: 'APPLICATION',
                status: 'ACCEPTED',
                message: 'Ready!',
                cvId: null,
                matchScore: 92,
                matchedSkills: ['TypeScript'],
                missingSkills: [],
                createdAt: new Date('2026-12-11T01:00:00.000Z'),
                student: {
                  id: 'student-carol',
                  fullName: 'Carol Eng',
                  headline: 'Fullstack Student',
                  location: 'HCMC',
                  user: { email: 'carol@example.edu' },
                },
              },
            ],
          },
        ]),
      },
      startupAvailability: {
        findMany: vi.fn().mockResolvedValue([
          {
            studentId: 'student-bob',
            isOpen: true,
            desiredRoles: ['Backend Dev'],
            commitmentHoursPerWeek: 12,
            pitch: 'Love building APIs',
            student: {
              id: 'student-bob',
              fullName: 'Bob Dev',
              headline: 'Backend Student',
              location: 'Da Nang',
              careerGoal: 'Startup Engineer',
              skills: [{ skill: { name: 'TypeScript' } }],
            },
          },
        ]),
      },
      startupMembershipRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'req-pending',
          projectId: 'proj-1',
          roleId: 'role-1',
          studentId: 'student-bob',
          direction: 'APPLICATION',
          status: 'PENDING',
          cvId: 'cv-1',
          matchScore: 88,
          matchedSkills: ['TypeScript'],
          missingSkills: [],
          project: {
            id: 'proj-1',
            founderStudentId: 'student-founder',
            title: 'Campus FoodShare',
            stage: 'MVP',
            domain: 'Sustainability',
            description: 'Platform connecting students.',
          },
          role: {
            id: 'role-1',
            title: 'Backend Co-founder',
            description: 'Build NestJS APIs',
            skills: [{ required: true, skill: { name: 'TypeScript' } }],
          },
          student: {
            id: 'student-bob',
            headline: 'Backend Student',
            biography: null,
            careerGoal: 'Startup Engineer',
            experience: [],
            projects: [],
            skills: [{ skill: { name: 'TypeScript' } }],
          },
          cv: {
            id: 'cv-1',
            storageKey: '11111111-1111-4111-8111-111111111111',
            sizeBytes: 1024,
            mimeType: 'application/pdf',
            originalName: 'bob-cv.pdf',
            deletedAt: null,
          },
        }),
      },
      cvAnalysis: {
        findFirst: vi.fn().mockResolvedValue({
          skills: [{ skill: { name: 'PostgreSQL' } }],
          summary: { projects: ['CareerMatch AI'], experience: ['Intern'] },
        }),
      },
    },
  };

  const ai = {
    calculateMatch: vi.fn(),
    adviseStartupFit: vi.fn().mockResolvedValue({
      summary: 'Strong backend fit.',
      teamValueAdd: ['TypeScript + PostgreSQL experience'],
      risksAndGaps: ['Align weekly hours'],
      interviewQuestions: ['How many hours/week?', 'Which project?'],
      provider: 'mock',
      model: 'mock-advisor-v1',
      advisoryOnly: true as const,
    }),
  };

  const cvStorage = {
    read: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4')),
  };

  const config = new ConfigService({
    CV_ANALYSIS_PROVIDER: overrides?.provider ?? 'mock',
  });

  const service = new StartupsService(
    db as never,
    ai as never,
    cvStorage as never,
    config,
  );
  return { service, db, ai, cvStorage };
}

describe('StartupsService', () => {
  it('enforces max 3 active startup projects per student', async () => {
    const { service } = makeService({ activeProjectCount: 3 });

    await expect(
      service.createProject('user-founder', {
        title: 'Fourth Project',
        tagline: 'Too many active startups',
        description: 'Detailed description exceeding twenty characters.',
        domain: 'EdTech',
        roles: [{ title: 'Developer' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reveals candidate contact email only after request is ACCEPTED', async () => {
    const { service } = makeService();
    const result = await service.listMyProjects('user-founder');
    const requests = result.data[0]?.requests ?? [];

    const pending = requests.find((r) => r.id === 'req-pending');
    const accepted = requests.find((r) => r.id === 'req-accepted');
    expect(pending?.student.contactEmail).toBeNull();
    expect(accepted?.student.contactEmail).toBe('carol@example.edu');
  });

  it('hides private CV and email in public available teammates directory', async () => {
    const { service } = makeService();
    const res = await service.listAvailableTeammates('user-founder', {});
    expect(res.data).toHaveLength(1);
    expect('email' in (res.data[0] as Record<string, unknown>)).toBe(false);
    expect('cvId' in (res.data[0] as Record<string, unknown>)).toBe(false);
  });

  it('allows project founder to download attached CV and blocks strangers', async () => {
    const { service, db } = makeService();
    const file = await service.downloadRequestCv('user-founder', 'req-pending');
    expect(file.originalName).toBe('bob-cv.pdf');

    db.client.studentProfile.findUnique.mockResolvedValueOnce({
      id: 'student-stranger',
      userId: 'user-stranger',
      fullName: 'Stranger',
      user: { id: 'user-stranger', email: 'stranger@example.edu' },
      skills: [],
    });
    await expect(
      service.downloadRequestCv('user-stranger', 'req-pending'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires consent for external AI provider and sends parsed CV context to adviseStartupFit', async () => {
    const { service, ai } = makeService({ provider: 'groq' });

    await expect(
      service.getRequestAiFit('user-founder', 'req-pending', {
        consentToExternalProcessing: false,
        locale: 'vi',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const advice = await service.getRequestAiFit('user-founder', 'req-pending', {
      consentToExternalProcessing: true,
      locale: 'vi',
    });
    expect(advice.advisoryOnly).toBe(true);
    expect(ai.adviseStartupFit).toHaveBeenCalledWith(
      expect.objectContaining({
        cvExtractedSkills: ['PostgreSQL'],
        cvProjects: ['CareerMatch AI'],
        locale: 'vi',
      }),
    );
  });
});
