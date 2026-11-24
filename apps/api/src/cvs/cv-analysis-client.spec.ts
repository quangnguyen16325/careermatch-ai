import { ConfigService } from '@nestjs/config';
import { CvAnalysisClient } from './cv-analysis-client.js';
const text = 'Built Python APIs with Docker.';
const payload = {
  provider: 'mock',
  model: 'mock-keyword',
  model_version: 'mock-keyword-v1',
  prompt_version: null,
  correlation_id: 'job',
  error_code: null,
  skills: [{ name: 'Python', confidence: 0.9, evidence: 'Python' }],
  education: [],
  projects: [],
  experience: [],
  certificates: [],
  career_goal: null,
};
describe('AI boundary validation', () => {
  const client = new CvAnalysisClient(
    new ConfigService({ AI_SERVICE_URL: 'http://ai:8001' }),
  );
  afterEach(() => vi.unstubAllGlobals());
  it('sends only text/correlation, never metadata or file keys', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(payload));
    vi.stubGlobal('fetch', fetch);
    const result = await client.analyze(text, 'job', 'mock', 'mock-keyword');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      text,
      correlation_id: 'job',
      expected_provider: 'mock',
      expected_model: 'mock-keyword',
      consent_to_external_processing: false,
    });
    expect(result.skills[0].name).toBe('python');
  });
  it.each([
    { ...payload, provider: 'gemini' },
    { ...payload, model: 'other' },
    { ...payload, correlation_id: 'foreign' },
    { ...payload, model_version: null },
    {
      ...payload,
      skills: [{ name: 'Python', confidence: 0.9, evidence: 'not in source' }],
    },
    { ...payload, skills: payload.skills.concat(payload.skills) },
  ])('rejects contradictory or unsupported output', async (data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(data)));
    await expect(
      client.analyze(text, 'job', 'mock', 'mock-keyword'),
    ).rejects.toMatchObject({ code: 'AI_INVALID_RESPONSE' });
  });
  it('maps only whitelisted errors without forwarding private payloads', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error_code: 'private-key-detail' }, { status: 503 }),
        ),
    );
    await expect(
      client.analyze(text, 'job', 'mock', 'mock-keyword'),
    ).rejects.toMatchObject({ message: 'AI_UNAVAILABLE' });
  });
  it('rejects excessive response bytes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('x'.repeat(256 * 1024 + 1))),
    );
    await expect(
      client.analyze(text, 'job', 'mock', 'mock-keyword'),
    ).rejects.toMatchObject({ code: 'AI_INVALID_RESPONSE' });
  });
  it('checks parser output bounds', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ text: 'x'.repeat(100001), parser_version: 'v1' }),
        ),
    );
    await expect(
      client.extract(Buffer.from('file'), 'application/pdf'),
    ).rejects.toMatchObject({ code: 'AI_INVALID_RESPONSE' });
  });
});
