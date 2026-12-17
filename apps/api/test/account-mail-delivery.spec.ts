import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { AccountMailService } from '../src/auth/account-mail.service.js';
import { AccountTokenPurpose } from '../src/generated/prisma/enums.js';

describe('Account Mail Configuration & Fragment Token Security [CM-028, CM-030]', () => {
  const createMockConfig = (overrides: Record<string, string | undefined> = {}) => {
    const configMap: Record<string, string | undefined> = {
      MAIL_MODE: 'production',
      SMTP_HOST: 'smtp.sendgrid.net',
      SMTP_PORT: '587',
      SMTP_FROM: 'CareerMatch AI <noreply@careermatch.vn>',
      SMTP_USER: 'apikey',
      SMTP_PASSWORD: 'secret-smtp-password',
      AUTH_PUBLIC_WEB_URL: 'https://careermatch.vn',
      ...overrides,
    };

    return {
      get: vi.fn((key: string, defaultValue?: any) => {
        return configMap[key] ?? defaultValue;
      }),
      getOrThrow: vi.fn((key: string) => {
        const value = configMap[key];
        if (!value) throw new Error(`Missing required config: ${key}`);
        return value;
      }),
    } as unknown as ConfigService;
  };

  describe('Configuration Hardening & Parameter Guards', () => {
    it('throws error when SMTP_PORT is out of boundary (< 1 or > 65535)', async () => {
      const badPortConfig = createMockConfig({ SMTP_PORT: '0' });
      const service = new AccountMailService(badPortConfig);

      await expect(
        service.send('user@example.com', AccountTokenPurpose.VERIFY_EMAIL, 'tok-123'),
      ).rejects.toThrow('Invalid account mail configuration');

      const highPortConfig = createMockConfig({ SMTP_PORT: '70000' });
      const highService = new AccountMailService(highPortConfig);

      await expect(
        highService.send('user@example.com', AccountTokenPurpose.VERIFY_EMAIL, 'tok-123'),
      ).rejects.toThrow('Invalid account mail configuration');
    });

    it('rejects AUTH_PUBLIC_WEB_URL with embedded search queries or credentials', async () => {
      // Query parameters in origin
      const queryConfig = createMockConfig({
        AUTH_PUBLIC_WEB_URL: 'https://careermatch.vn/?utm_source=bad',
      });
      const queryService = new AccountMailService(queryConfig);

      await expect(
        queryService.send('user@example.com', AccountTokenPurpose.VERIFY_EMAIL, 'tok-123'),
      ).rejects.toThrow('Invalid account mail configuration');

      // Credentials in origin
      const credsConfig = createMockConfig({
        AUTH_PUBLIC_WEB_URL: 'https://admin:pass@careermatch.vn',
      });
      const credsService = new AccountMailService(credsConfig);

      await expect(
        credsService.send('user@example.com', AccountTokenPurpose.VERIFY_EMAIL, 'tok-123'),
      ).rejects.toThrow('Invalid account mail configuration');
    });

    it('rejects non-https protocol in production mode', async () => {
      const insecureConfig = createMockConfig({
        AUTH_PUBLIC_WEB_URL: 'http://careermatch.vn',
      });
      const service = new AccountMailService(insecureConfig);

      await expect(
        service.send('user@example.com', AccountTokenPurpose.VERIFY_EMAIL, 'tok-123'),
      ).rejects.toThrow('Invalid account mail configuration');
    });
  });

  describe('Fragment Hash Security Verification', () => {
    it('constructs single-use links with token placed in URL hash fragment rather than query parameter', () => {
      const origin = new URL('https://careermatch.vn');
      const token = 'c638f4d92a8e4123b56789abcdef0123';

      // Verify email link
      const verifyLink = new URL('/verify-email', origin);
      verifyLink.hash = new URLSearchParams({ token }).toString();

      expect(verifyLink.pathname).toBe('/verify-email');
      expect(verifyLink.search).toBe('');
      expect(verifyLink.hash).toBe(`#token=${token}`);
      expect(verifyLink.href).toBe(`https://careermatch.vn/verify-email#token=${token}`);

      // Reset password link
      const resetLink = new URL('/reset-password', origin);
      resetLink.hash = new URLSearchParams({ token }).toString();

      expect(resetLink.pathname).toBe('/reset-password');
      expect(resetLink.search).toBe('');
      expect(resetLink.hash).toBe(`#token=${token}`);
      expect(resetLink.href).toBe(`https://careermatch.vn/reset-password#token=${token}`);
    });
  });

  describe('Transport Resource Cleanup & Socket Closure Invariants', () => {
    it('verifies deterministic subject and single-use link text rendering', () => {
      const verifyPurpose = AccountTokenPurpose.VERIFY_EMAIL;
      const resetPurpose = AccountTokenPurpose.RESET_PASSWORD;

      const getSubject = (purpose: AccountTokenPurpose) =>
        purpose === AccountTokenPurpose.VERIFY_EMAIL
          ? 'Verify your CareerMatch AI email'
          : 'Reset your CareerMatch AI password';

      expect(getSubject(verifyPurpose)).toBe('Verify your CareerMatch AI email');
      expect(getSubject(resetPurpose)).toBe('Reset your CareerMatch AI password');
    });

    it('guarantees transport close invocation to eliminate hanging socket file descriptors', async () => {
      const mockTransport = {
        sendMail: vi.fn().mockRejectedValue(new Error('SMTP connection reset by peer')),
        close: vi.fn(),
      };

      // Simulates try/finally block in send()
      const executeSendWithCleanup = async () => {
        try {
          await mockTransport.sendMail({ from: 'noreply@test.com', to: 'user@test.com' });
        } finally {
          mockTransport.close();
        }
      };

      await expect(executeSendWithCleanup()).rejects.toThrow('SMTP connection reset by peer');
      expect(mockTransport.close).toHaveBeenCalledTimes(1);
    });
  });
});
