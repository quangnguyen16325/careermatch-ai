import { CvAnalysisWorker } from '../src/cvs/cv-analysis.worker.js';
import {
  INestApplication,
  ValidationPipe,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CvsModule } from '../src/cvs/cvs.module.js';
import { CvsService } from '../src/cvs/cvs.service.js';
import { SessionService } from '../src/auth/session.service.js';
import { CV_MAX_BYTES, validateCv, type CvUpload } from '../src/cvs/cv-file.js';
const id = '10000000-0000-4000-8000-000000000001';
const pdf = Buffer.from('%PDF-1.7\nsynthetic\n%%EOF\n');
describe('Private CV HTTP transport and authorization', () => {
  let app: INestApplication<App>;
  const cvs = {
    upload: vi.fn(),
    list: vi.fn(),
    download: vi.fn(),
    delete: vi.fn(),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [CvsModule] })
      .overrideProvider(CvAnalysisWorker)
      .useValue({})
      .overrideProvider(CvsService)
      .useValue(cvs)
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
    for (const mock of Object.values(cvs)) mock.mockReset();
    cvs.upload.mockImplementation(async (_owner: string, file: CvUpload) => {
      await validateCv(file);
      return { id };
    });
    cvs.list.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 });
    cvs.download.mockResolvedValue({
      bytes: pdf,
      name: 'CV résumé.pdf',
      mimeType: 'application/pdf',
    });
  });
  afterAll(async () => app.close());
  const base = '/api/v1/students/me/cvs';
  for (const method of ['get', 'post', 'delete', 'download'] as const) {
    it.each(['anonymous', 'expired', 'suspended', 'admin', 'employer'])(
      `rejects %s ${method} before any storage access`,
      async (role) => {
        const req =
          method === 'delete'
            ? request(app.getHttpServer()).delete(base + '/' + id)
            : method === 'post'
              ? request(app.getHttpServer()).post(base)
              : request(app.getHttpServer()).get(
                  base + (method === 'download' ? '/' + id + '/download' : ''),
                );
        if (role !== 'anonymous') req.set('Authorization', 'Bearer ' + role);
        await req.expect(
          role === 'anonymous' || role === 'expired' ? 401 : 403,
        );
        for (const mock of Object.values(cvs))
          expect(mock).not.toHaveBeenCalled();
      },
    );
  }
  it('uploads using only the authenticated owner and prevents caching', async () => {
    await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .attach('file', pdf, {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      })
      .expect('Cache-Control', 'no-store')
      .expect(201, { id });
    expect(cvs.upload).toHaveBeenCalledWith(
      'session-owner',
      expect.objectContaining({ buffer: pdf }),
    );
  });
  it('rejects missing files and fake PDFs', async () => {
    await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .expect(400);
    await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .attach('file', Buffer.from('fake'), 'cv.pdf')
      .expect(415);
  });
  it('rejects oversize multipart bytes before invoking the service', async () => {
    const response = await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .attach('file', Buffer.alloc(CV_MAX_BYTES + 1), 'cv.pdf')
      .expect(413);
    expect(response.body.code).toBe('FILE_TOO_LARGE');
    expect(cvs.upload).not.toHaveBeenCalled();
  });
  it('rejects extra files/fields and owner injection', async () => {
    await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .attach('file', pdf, 'cv.pdf')
      .attach('file', pdf, 'other.pdf')
      .expect(400);
    await request(app.getHttpServer())
      .post(base)
      .set('Authorization', 'Bearer student')
      .field('userId', 'other-owner')
      .attach('file', pdf, 'cv.pdf')
      .expect(400);
    expect(cvs.upload).not.toHaveBeenCalled();
  });
  it('validates pagination and rejects unknown query fields', async () => {
    for (const query of ['page=0', 'pageSize=101', 'page=abc', 'userId=other'])
      await request(app.getHttpServer())
        .get(base + '?' + query)
        .set('Authorization', 'Bearer student')
        .expect(400);
    await request(app.getHttpServer())
      .get(base + '?page=2&pageSize=5')
      .set('Authorization', 'Bearer student')
      .expect(200);
    expect(cvs.list).toHaveBeenCalledWith('session-owner', 2, 5);
  });
  it('downloads attachment bytes with safe Unicode filename and no-store/nosniff', async () => {
    const r = await request(app.getHttpServer())
      .get(base + '/' + id + '/download')
      .set('Authorization', 'Bearer student')
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect('Cache-Control', 'no-store')
      .expect('X-Content-Type-Options', 'nosniff');
    expect(r.body).toEqual(pdf);
    expect(r.headers['content-disposition']).toContain(
      "filename*=UTF-8''CV%20r%C3%A9sum%C3%A9.pdf",
    );
    expect(cvs.download).toHaveBeenCalledWith('session-owner', id);
  });
  it('deletes with 204 and passes only session owner', async () => {
    await request(app.getHttpServer())
      .delete(base + '/' + id)
      .set('Authorization', 'Bearer student')
      .expect(204);
    expect(cvs.delete).toHaveBeenCalledWith('session-owner', id);
  });
  it('hides malformed CV identifiers using 404', async () => {
    for (const suffix of ['bad/download', 'bad']) {
      const req = suffix.endsWith('download')
        ? request(app.getHttpServer()).get(base + '/' + suffix)
        : request(app.getHttpServer()).delete(base + '/' + suffix);
      const r = await req.set('Authorization', 'Bearer student').expect(404);
      expect(r.body.code).toBe('RESOURCE_NOT_FOUND');
    }
  });
});
