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

  it('sends bounded skill-match requests and validates advisory match output', async () => {
    const response = {
      score: 72,
      skill_score: 72,
      semantic_score: null,
      matched_skills: ['Python'],
      missing_skills: ['Docker'],
      explanation: 'Matched 1 of 2 required skills.',
      engine_version: 'rule-based-v1',
      advisory_only: true,
    };
    const fetch = vi.fn().mockResolvedValue(Response.json(response));
    vi.stubGlobal('fetch', fetch);

    await expect(
      client.calculateMatch({
        studentId: 'student-1',
        jobId: 'job-1',
        studentSkills: ['Python'],
        requiredSkills: ['Python', 'Docker'],
        preferredSkills: [],
      }),
    ).resolves.toEqual({
      score: 72,
      skillScore: 72,
      semanticScore: null,
      matchedSkills: ['Python'],
      missingSkills: ['Docker'],
      explanation: 'Matched 1 of 2 required skills.',
      engineVersion: 'rule-based-v1',
      advisoryOnly: true,
    });
    expect(fetch).toHaveBeenCalledWith(
      'http://ai:8001/v1/matches/calculate',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          student_id: 'student-1',
          job_id: 'job-1',
          student_skills: ['Python'],
          required_skills: ['Python', 'Docker'],
          preferred_skills: [],
          include_semantic: false,
        }),
      }),
    );
  });

  it.each([
    { score: 101 },
    { advisory_only: false },
    { matched_skills: ['Python'], missing_skills: ['python'] },
    { explanation: '' },
    { engine_version: 'untrusted version' },
  ])('rejects invalid match output: %o', async (override) => {
    const response = {
      score: 72,
      skill_score: 72,
      semantic_score: null,
      matched_skills: ['Python'],
      missing_skills: ['Docker'],
      explanation: 'Matched 1 of 2 required skills.',
      engine_version: 'rule-based-v1',
      advisory_only: true,
      ...override,
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(response)));
    await expect(
      client.calculateMatch({
        studentId: 'student-1',
        jobId: 'job-1',
        studentSkills: ['Python'],
        requiredSkills: ['Python', 'Docker'],
        preferredSkills: [],
      }),
    ).rejects.toMatchObject({ code: 'AI_INVALID_RESPONSE' });
  });
});

describe('match request cancellation', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('propagates a shared request budget to the outbound fetch', async () => {
    const controller = new AbortController();
    const pending = vi.fn().mockImplementation((_, options: RequestInit) => new Promise((_, reject) => {
      options.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    }));
    vi.stubGlobal('fetch', pending);
    const client = new CvAnalysisClient(new ConfigService({ AI_SERVICE_URL: 'http://ai:8001' }));
    const assertion = expect(client.calculateMatch({ studentId: 's', jobId: 'j', studentSkills: ['python'], requiredSkills: ['python'], preferredSkills: [] }, controller.signal)).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
    controller.abort();
    await assertion;
    expect(pending).toHaveBeenCalledTimes(1);
  });
});
