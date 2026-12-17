import { describe, expect, it } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { isAllowedSessionOrigin } from './session-origin.js';
const origin = 'http://localhost:15147';
const env = {
  WEB_ORIGIN: 'http://careermatch.test:8088',
  AUTH_LOCAL_DEMO: 'true',
  MAIL_MODE: 'local',
  AUTH_COOKIE_SECURE: 'false',
  AUTH_LOCAL_DEMO_ORIGIN: origin,
};
describe('session Origin allowlist', () => {
  it('retains the configured primary origin and rejects absent origins', () => {
    expect(isAllowedSessionOrigin(env.WEB_ORIGIN, new ConfigService(env))).toBe(
      true,
    );
    expect(isAllowedSessionOrigin(undefined, new ConfigService(env))).toBe(
      false,
    );
  });
  it('accepts only the exact configured loopback demo alias', () => {
    const config = new ConfigService(env);
    expect(isAllowedSessionOrigin(origin, config)).toBe(true);
    for (const value of [
      'null',
      'http://localhost:15148',
      'http://evil.test',
      'http://localhost.evil.test:15147',
      origin + '/',
      origin + '/path',
    ])
      expect(isAllowedSessionOrigin(value, config)).toBe(false);
  });
  it('rejects the alias unless every local-only condition is present', () => {
    for (const override of [
      { APP_ENV: 'production' },
      { APP_ENV: 'staging' },
      { AUTH_LOCAL_DEMO: 'false' },
      { MAIL_MODE: 'smtp' },
      { AUTH_COOKIE_SECURE: 'true' },
      { AUTH_LOCAL_DEMO_ORIGIN: '' },
    ])
      expect(
        isAllowedSessionOrigin(
          origin,
          new ConfigService({ ...env, ...override }),
        ),
      ).toBe(false);
  });
  it('rejects even explicitly configured remote, credentialed or path aliases', () => {
    for (const alias of [
      'http://evil.test',
      'http://127.1:15147',
      origin + '/path',
      origin + '#secret',
      origin + '?x=1',
      'http://user:pass@localhost:15147',
    ])
      expect(
        isAllowedSessionOrigin(
          alias,
          new ConfigService({ ...env, AUTH_LOCAL_DEMO_ORIGIN: alias }),
        ),
      ).toBe(false);
  });
});
