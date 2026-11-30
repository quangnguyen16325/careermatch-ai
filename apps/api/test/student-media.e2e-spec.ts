import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { StudentsModule } from '../src/students/students.module.js';
import { SessionService } from '../src/auth/session.service.js';
import { StudentProfileMediaService } from '../src/students/student-media.service.js';
describe('Student image HTTP access', () => {
  let app!: INestApplication;
  const media = { read: vi.fn().mockResolvedValue({ bytes: Buffer.from('image'), mimeType: 'image/png' }), change: vi.fn().mockResolvedValue({ version: 3 }) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [StudentsModule] })
      .overrideProvider(StudentProfileMediaService).useValue(media)
      .overrideProvider(SessionService).useValue({ me: vi.fn(async (token: string) => ({ id: 'owner', role: token === 'Bearer student' ? 'STUDENT' : 'EMPLOYER' })) }).compile();
    app = module.createNestApplication(); await app.init();
  });
  afterAll(async () => { await app.close(); });
  beforeEach(() => { vi.clearAllMocks(); });
  it('requires authentication and denies employers', async () => {
    await request(app.getHttpServer()).get('/students/me/profile/media/avatar').expect(401);
    await request(app.getHttpServer()).get('/students/me/profile/media/avatar').set('Authorization', 'Bearer employer').expect(403);
    expect(media.read).not.toHaveBeenCalled();
  });
  it('returns only owner media with private cache headers', async () => {
    const result = await request(app.getHttpServer()).get('/students/me/profile/media/avatar').set('Authorization', 'Bearer student').expect(200);
    expect(result.headers['cache-control']).toBe('private, no-store');
    expect(result.headers['x-content-type-options']).toBe('nosniff');
    expect(media.read).toHaveBeenCalledWith('owner', 'avatar');
  });
  it('validates kind before invoking storage', async () => {
    await request(app.getHttpServer()).delete('/students/me/profile/media/other').set('Authorization', 'Bearer student').expect(400);
    expect(media.change).not.toHaveBeenCalled();
  });
  it('passes multipart image and principal to the media service', async () => {
    await request(app.getHttpServer()).post('/students/me/profile/media/avatar').set('Authorization', 'Bearer student').attach('file', Buffer.from('image'), 'photo.png').expect(200);
    expect(media.change).toHaveBeenCalledWith('owner', 'avatar', expect.objectContaining({ buffer: expect.any(Buffer) }));
  });
});
