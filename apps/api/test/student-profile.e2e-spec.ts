import {
  ConflictException,
  INestApplication,
  UnauthorizedException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { StudentsModule } from '../src/students/students.module.js';
import { StudentsService } from '../src/students/students.service.js';
import { SessionService } from '../src/auth/session.service.js';
import { UserRole } from '../src/generated/prisma/enums.js';
describe('Student profile HTTP authorization and validation', () => {
  let app!: INestApplication<App>;
  const service = {
    getProfile: vi.fn(),
    createProfile: vi.fn(),
    updateProfile: vi.fn(),
    replaceSkills: vi.fn(),
  };
  const skillId = '10000000-0000-4000-8000-000000000001';
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [StudentsModule] })
      .overrideProvider(StudentsService)
      .useValue(service)
      .overrideProvider(SessionService)
      .useValue({
        me: vi.fn(async (token: string) => {
          if (token === 'Bearer expired')
            throw new UnauthorizedException({
              code: 'AUTHENTICATION_REQUIRED',
            });
          if (token === 'Bearer suspended')
            throw new ForbiddenException({ code: 'ACCOUNT_SUSPENDED' });
          return {
            id: 'session-owner',
            status: 'ACTIVE',
            role:
              token === 'Bearer student'
                ? UserRole.STUDENT
                : token === 'Bearer admin'
                  ? UserRole.ADMIN
                  : UserRole.EMPLOYER,
          };
        }),
      })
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
  beforeEach(() => {
    for (const mock of Object.values(service))
      mock.mockReset().mockResolvedValue({ id: 'profile', version: 1 });
  });
  afterAll(async () => {
    if (app) await app.close();
  });
  it.each(['get', 'post', 'patch', 'put'] as const)(
    'rejects anonymous %s access',
    async (method) => {
      const path = method === 'put' ? 'skills' : 'profile';
      await request(app.getHttpServer())
        [method]('/api/v1/students/me/' + path)
        .send({})
        .expect(401);
      expect(service.getProfile).not.toHaveBeenCalled();
      expect(service.createProfile).not.toHaveBeenCalled();
      expect(service.updateProfile).not.toHaveBeenCalled();
      expect(service.replaceSkills).not.toHaveBeenCalled();
    },
  );
  it.each(['employer', 'admin', 'expired', 'suspended'])(
    'rejects %s identity before service access',
    async (token) => {
      await request(app.getHttpServer())
        .get('/api/v1/students/me/profile')
        .set('Authorization', 'Bearer ' + token)
        .expect(token === 'expired' ? 401 : 403);
      expect(service.getProfile).not.toHaveBeenCalled();
    },
  );
  it('gets only the session-owned profile and prevents caching', async () => {
    const result = await request(app.getHttpServer())
      .get('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .expect(200);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(service.getProfile).toHaveBeenCalledWith('session-owner');
  });
  it('validates and transforms structured profile fields', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .send({
        expectedVersion: 0,
        fullName: ' Alice ',
        headline: null,
        education: [
          {
            institution: ' VKU ',
            qualification: ' Bachelor ',
            startDate: '2024-09-01',
          },
        ],
        experience: [
          {
            employer: ' Company ',
            title: ' Intern ',
            startDate: '2025-06-01',
            endDate: null,
          },
        ],
        projects: [
          {
            name: ' API ',
            description: ' Student project ',
            url: 'https://example.com/project',
          },
        ],
      })
      .expect(200);
    expect(service.updateProfile).toHaveBeenCalledWith(
      'session-owner',
      expect.objectContaining({
        expectedVersion: 0,
        fullName: 'Alice',
        education: [
          expect.objectContaining({
            institution: 'VKU',
            qualification: 'Bachelor',
          }),
        ],
      }),
    );
  });
  it.each([
    { fullName: ' ', expectedVersion: 0 },
    { fullName: null, expectedVersion: 0 },
    { headline: 'x'.repeat(161), expectedVersion: 0 },
    { graduationYear: '2027', expectedVersion: 0 },
    { graduationYear: 2101, expectedVersion: 0 },
    { careerGoal: 'x'.repeat(2001), expectedVersion: 0 },
    { fullName: 'Alice' },
    { fullName: 'Alice', expectedVersion: 2147483647 },
    { fullName: 'Alice', expectedVersion: null },
    { fullName: 'Alice', expectedVersion: 0, userId: 'another-user' },
    { fullName: 'Alice', expectedVersion: 0, skills: [] },
    { education: null, expectedVersion: 0 },
    {
      education: [
        { institution: 'VKU', qualification: 'BSc', startDate: '2025-02-30' },
      ],
      expectedVersion: 0,
    },
    {
      education: [
        {
          institution: 'VKU',
          qualification: 'BSc',
          startDate: '2025-09-01',
          userId: 'other',
        },
      ],
      expectedVersion: 0,
    },
    {
      experience: [{ employer: '', title: 'Intern', startDate: '2025-06-01' }],
      expectedVersion: 0,
    },
    {
      projects: [
        { name: 'Project', description: 'Useful', url: 'javascript:alert(1)' },
      ],
      expectedVersion: 0,
    },
    {
      projects: [
        {
          name: 'Project',
          description: 'Useful',
          url: 'https://user:secret@example.com',
        },
      ],
      expectedVersion: 0,
    },
    {
      projects: Array.from({ length: 21 }, () => ({
        name: 'Project',
        description: 'Useful',
      })),
      expectedVersion: 0,
    },
  ])('rejects invalid or injected profile payload %#', async (payload) => {
    const response = await request(app.getHttpServer())
      .patch('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .send(payload)
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(service.updateProfile).not.toHaveBeenCalled();
  });
  it('returns the common safe error envelope and a generated request ID for conflicts', async () => {
    service.updateProfile.mockRejectedValueOnce(
      new ConflictException({ code: 'PROFILE_VERSION_CONFLICT' }),
    );
    const response = await request(app.getHttpServer())
      .patch('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .send({ expectedVersion: 0, headline: 'Student' })
      .expect(409);
    expect(response.body).toMatchObject({
      code: 'PROFILE_VERSION_CONFLICT',
      details: [],
      requestId: expect.any(String),
    });
    expect(response.headers['x-request-id']).toBe(response.body.requestId);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('requires a name only on profile creation', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .send({ headline: 'Student' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/students/me/profile')
      .set('Authorization', 'Bearer student')
      .send({ fullName: ' Alice ', projects: [] })
      .expect(201);
    expect(service.createProfile).toHaveBeenCalledWith(
      'session-owner',
      expect.objectContaining({ fullName: 'Alice', projects: [] }),
    );
  });
  it.each([
    { expectedVersion: 0, skills: [{ skillId, level: 6 }] },
    { expectedVersion: 0, skills: [{ skillId, level: 0 }] },
    { expectedVersion: 0, skills: [{ skillId, source: 'AI' }] },
    { expectedVersion: 0, skills: [{ skillId }, { skillId }] },
    { expectedVersion: 0, skills: [{ skillId: 'not-a-uuid' }] },
    { expectedVersion: 0, skills: null },
    {
      expectedVersion: 0,
      skills: Array.from({ length: 101 }, () => ({ skillId })),
    },
    { skills: [] },
  ])('rejects invalid skill selection %#', async (payload) => {
    await request(app.getHttpServer())
      .put('/api/v1/students/me/skills')
      .set('Authorization', 'Bearer student')
      .send(payload)
      .expect(400);
    expect(service.replaceSkills).not.toHaveBeenCalled();
  });
  it('allows atomic clearing and nullable skill levels', async () => {
    for (const skills of [[], [{ skillId, level: null }]])
      await request(app.getHttpServer())
        .put('/api/v1/students/me/skills')
        .set('Authorization', 'Bearer student')
        .send({ expectedVersion: 1, skills })
        .expect(200);
    expect(service.replaceSkills).toHaveBeenCalledWith(
      'session-owner',
      expect.objectContaining({ expectedVersion: 1, skills: [] }),
    );
  });
});
