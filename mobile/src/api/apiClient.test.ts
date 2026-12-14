import { describe, expect, it, vi } from "vitest";
import { ApiError, MobileApiClient } from "./apiClient";
import type { TokenStorageAdapter } from "./tokenStorage";

function createMemoryStorage(initial?: {
  accessToken: string | null;
  refreshToken: string | null;
}): TokenStorageAdapter {
  let state = initial ?? { accessToken: null, refreshToken: null };
  return {
    async getTokens() {
      return { ...state };
    },
    async saveTokens(accessToken, refreshToken) {
      state = { accessToken, refreshToken };
    },
    async clearTokens() {
      state = { accessToken: null, refreshToken: null };
    },
  };
}

describe("MobileApiClient", () => {
  it("rotates refresh token automatically on 401 and retries original request", async () => {
    const storage = createMemoryStorage({
      accessToken: "expired-access",
      refreshToken: "r".repeat(43),
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "AUTHENTICATION_REQUIRED" }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: "fresh-access",
            refreshToken: "n".repeat(43),
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "student-1", role: "STUDENT" }), {
          status: 200,
        }),
      );

    const client = new MobileApiClient(
      () => "http://example.test/api/v1",
      storage,
      fetchMock,
    );
    await client.hydrateTokens();

    const user = await client.get<{ id: string }>("/auth/me");
    expect(user.id).toBe("student-1");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "http://example.test/api/v1/auth/mobile/refresh",
    );
    expect((await storage.getTokens()).accessToken).toBe("fresh-access");
  });

  it("clears tokens and notifies unauthorized listeners when refresh fails", async () => {
    const storage = createMemoryStorage({
      accessToken: "expired-access",
      refreshToken: "r".repeat(43),
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "AUTHENTICATION_REQUIRED" }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "INVALID_REFRESH_TOKEN" }), {
          status: 401,
        }),
      );

    const onUnauthorized = vi.fn();
    const client = new MobileApiClient(
      () => "http://example.test/api/v1",
      storage,
      fetchMock,
    );
    client.onUnauthorized(onUnauthorized);
    await client.hydrateTokens();

    await expect(client.get("/auth/me")).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect((await storage.getTokens()).refreshToken).toBeNull();
  });
});
