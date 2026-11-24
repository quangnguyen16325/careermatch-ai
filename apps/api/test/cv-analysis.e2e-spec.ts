import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  UnauthorizedException,
} from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CvsModule } from '../src/cvs/cvs.module.js';
import { CvAnalysisService } from '../src/cvs/cv-analysis.service.js';
import { CvAnalysisWorker } from '../src/cvs/cv-analysis.worker.js';
import { SessionService } from '../src/auth/session.service.js';
const cv = '10000000-0000-4000-8000-000000000001';
const analysis = '20000000-0000-4000-8000-000000000001';
describe('Owned CV analysis HTTP boundary', () => {
  let app: INestApplication<App>;
  const service = { start: vi.fn(), get: vi.fn() };
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [CvsModule] })
      .overrideProvider(CvAnalysisService)
      .useValue(service)
      .overrideProvider(CvAnalysisWorker)
      .useValue({})
      .overrideProvider(SessionService)
      .useValue({
        me: vi.fn(async (token: string) => {
          if (token === 'Bearer expired')
            throw new UnauthorizedException({
              code: 'AUTHENTICATION_REQUIRED',
            });
          return {
            id: 'session-owner',
            status: 'ACTIVE',
            role:
              token === 'Bearer student'
                ? 'STUDENT'
                : token === 'Bearer admin'
                  ? 'ADMIN'
                  : 'EMPLOYER',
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
    vi.clearAllMocks();
    service.start.mockResolvedValue({ id: analysis, status: 'QUEUED' });
    service.get.mockResolvedValue({ id: analysis, status: 'COMPLETED' });
  });
  afterAll(async () => app.close());
  const path = '/api/v1/students/me/cvs/' + cv + '/analyses';
  for (const method of ['post', 'get'] as const) {
    it.each(['anonymous', 'expired', 'employer', 'admin'])(
      `denies %s ${method} before persistence`,
      async (role) => {
        const req = request(app.getHttpServer())[method](
          path + (method === 'get' ? '/' + analysis : ''),
        );
        if (role !== 'anonymous') req.set('Authorization', 'Bearer ' + role);
        await req.expect(
          role === 'anonymous' || role === 'expired' ? 401 : 403,
        );
        expect(service.start).not.toHaveBeenCalled();
        expect(service.get).not.toHaveBeenCalled();
      },
    );
  }
  it('documents consent and the persisted analysis response in live Swagger', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    const route = document.paths['/api/v1/students/me/cvs/{cvId}/analyses'];
    expect(JSON.stringify(route?.post?.responses['202'])).toContain(
      'catalogSkills',
    );
    expect(
      JSON.stringify(document.components?.schemas?.StartAnalysisDto),
    ).toContain('consentToExternalProcessing');
  });
  it('queues without a body for mock and resolves owner from the session', async () => {
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', 'Bearer student')
      .expect('Cache-Control', 'no-store')
      .expect(202);
    expect(service.start).toHaveBeenCalledWith('session-owner', cv, false);
  });
  it('accepts only explicit boolean consent', async () => {
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', 'Bearer student')
      .send({ consentToExternalProcessing: true })
      .expect(202);
    expect(service.start).toHaveBeenCalledWith('session-owner', cv, true);
    for (const value of ['true', 1, null])
      await request(app.getHttpServer())
        .post(path)
        .set('Authorization', 'Bearer student')
        .send({ consentToExternalProcessing: value })
        .expect(400);
  });
  it('rejects identity/provider injection and malformed ids', async () => {
    for (const body of [
      { userId: 'foreign' },
      { provider: 'mock' },
      { model: 'injected' },
    ])
      await request(app.getHttpServer())
        .post(path)
        .set('Authorization', 'Bearer student')
        .send(body)
        .expect(400);
    await request(app.getHttpServer())
      .post(path.replace(cv, 'bad'))
      .set('Authorization', 'Bearer student')
      .expect(404);
    expect(service.start).not.toHaveBeenCalled();
  });
  it('queries analysis together with its supplied CV and session owner', async () => {
    await request(app.getHttpServer())
      .get(path + '/' + analysis)
      .set('Authorization', 'Bearer student')
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(service.get).toHaveBeenCalledWith('session-owner', cv, analysis);
  });
});
