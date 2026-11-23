import { describe, expect, it, vi } from "vitest";
import {
  AuthApiError,
  apiBaseUrl,
  forgotPassword,
  login,
  logout,
  mapAuthApiError,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "./authApi";

function jsonResponse(body: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const token = "a".repeat(43);
const validLogin = {
  email: "  employer@example.com ",
  password: "a-very-long-password",
};

describe("auth API client", () => {
  it("uses the configured API base, normalizes email and includes cookies for login", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({
        user: {
          id: "u1",
          email: "employer@example.com",
          role: "EMPLOYER",
          status: "ACTIVE",
          emailVerified: "2026-01-01T00:00:00Z",
        },
        accessToken: "access",
        tokenType: "Bearer",
        expiresIn: 900,
      }),
    );

    await login(validLogin, fetcher);

    expect(fetcher).toHaveBeenCalledWith(
      `${apiBaseUrl}/auth/login`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({
          email: "employer@example.com",
          password: validLogin.password,
        }),
      }),
    );
  });

  it("does not send an invalid login request", async () => {
    const fetcher = vi.fn();
    await expect(
      login({ email: "bad", password: "short" }, fetcher),
    ).rejects.toMatchObject({
      name: "AuthValidationError",
      fields: { email: expect.any(String), password: expect.any(String) },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("logs out through the cookie-backed endpoint without a request body", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    await logout(fetcher);
    expect(fetcher).toHaveBeenCalledWith(
      `${apiBaseUrl}/auth/logout`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
    expect(fetcher.mock.calls[0][1]).not.toHaveProperty("body");
  });

  it("maps recovery requests to the contracted payloads and routes", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { message: "If eligible, verification instructions will be sent." },
          202,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          { message: "If eligible, password reset instructions will be sent." },
          202,
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await resendVerification({ email: " Employer@Example.com " }, fetcher);
    await forgotPassword({ email: " Employer@Example.com " }, fetcher);
    await verifyEmail({ token }, fetcher);
    await resetPassword({ token, newPassword: "new-password-123" }, fetcher);

    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `${apiBaseUrl}/auth/resend-verification`,
      `${apiBaseUrl}/auth/forgot-password`,
      `${apiBaseUrl}/auth/verify-email`,
      `${apiBaseUrl}/auth/reset-password`,
    ]);
    expect(JSON.parse(fetcher.mock.calls[0][1].body as string)).toEqual({
      email: "employer@example.com",
    });
    expect(JSON.parse(fetcher.mock.calls[2][1].body as string)).toEqual({
      token,
    });
    expect(JSON.parse(fetcher.mock.calls[3][1].body as string)).toEqual({
      token,
      newPassword: "new-password-123",
    });
  });

  it("rejects invalid tokens and passwords before making requests", async () => {
    const fetcher = vi.fn();
    await expect(verifyEmail({ token: "bad" }, fetcher)).rejects.toMatchObject({
      name: "AuthValidationError",
    });
    await expect(
      resetPassword({ token, newPassword: "short" }, fetcher),
    ).rejects.toMatchObject({ name: "AuthValidationError" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ["verify", (fetcher: typeof fetch) => verifyEmail({ token }, fetcher), 400, "INVALID_VERIFICATION_TOKEN"],
    ["reset", (fetcher: typeof fetch) => resetPassword({ token, newPassword: "new-password-123" }, fetcher), 400, "INVALID_RESET_TOKEN"],
    ["recovery rate limit", (fetcher: typeof fetch) => forgotPassword({ email: "employer@example.com" }, fetcher), 429, "RATE_LIMITED"],
  ] as const)("maps %s failures to safe auth errors", async (_name, request, status, code) => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ code, message: "private backend detail" }, status));
    let failure: unknown;
    try {
      await request(fetcher);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(AuthApiError);
    expect(mapAuthApiError(failure).message).not.toContain("private backend detail");
  });

  it.each([
    [400, "VALIDATION_ERROR"],
    [401, "INVALID_CREDENTIALS"],
    [403, "EMAIL_NOT_VERIFIED"],
    [429, "RATE_LIMITED"],
  ] as const)(
    "maps HTTP %i backend errors without exposing raw payloads",
    async (status, code) => {
      const fetcher = vi
        .fn()
        .mockResolvedValue(
          jsonResponse(
            { code, message: "internal detail should not leak" },
            status,
            status === 429 ? { "Retry-After": "30" } : {},
          ),
        );
      let failure: unknown;
      try {
        await login(validLogin, fetcher);
      } catch (error) {
        failure = error;
      }
      expect(failure).toBeInstanceOf(AuthApiError);
      expect((failure as AuthApiError).status).toBe(status);
      expect(mapAuthApiError(failure).message).not.toContain("internal detail");
      if (status === 429)
        expect(mapAuthApiError(failure).retryAfterSeconds).toBe(30);
    },
  );

  it("maps network failures to a safe user message", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValue(new TypeError("socket secret details"));
    let failure: unknown;
    try {
      await login(validLogin, fetcher);
    } catch (error) {
      failure = error;
    }
    expect(failure).toMatchObject({ name: "AuthApiError", status: 0 });
    expect(mapAuthApiError(failure).message).toContain("Không thể kết nối");
    expect(mapAuthApiError(failure).message).not.toContain("socket secret");
  });
});
