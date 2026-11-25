
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  apiClient,
} from "./apiClient";

import {
  getWorkspaceAccess,
  clearWorkspaceSession,
} from "../../features/auth/workspaceSession";

vi.mock("../../features/auth/workspaceSession", () => ({
  getWorkspaceAccess: vi.fn(),
  clearWorkspaceSession: vi.fn(),
}));

const sessionMock = vi.mocked(getWorkspaceAccess);
const clearSessionMock = vi.mocked(clearWorkspaceSession);

function jsonResponse(
  body: unknown,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

describe("Shared API Client", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    sessionMock.mockResolvedValue({
      status: "authenticated",
      role: "STUDENT",
      accessToken: "test-token",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends GET with Bearer authentication", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ id: "profile-1" }),
    );

    const result = await apiClient.get(
      "/students/me/profile",
      undefined,
      fetcher,
    );

    expect(result).toEqual({
      id: "profile-1",
    });

    expect(sessionMock).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledTimes(1);

    const [url, options] = fetcher.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(url).toBe(
      "http://localhost:3000/api/v1/students/me/profile",
    );

    expect(options.method).toBe("GET");
    expect(options.cache).toBe("no-store");

    const headers = new Headers(options.headers);

    expect(headers.get("Authorization")).toBe(
      "Bearer test-token",
    );

    expect(headers.get("Accept")).toBe(
      "application/json",
    );
  });

  it("uses the provided accessToken without resolving workspace session again", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ id: "company-1" }),
    );

    const result = await apiClient.request(
      "GET",
      "/companies/my",
      {
        accessToken: "employer-token",
        fetcher,
      },
    );

    expect(result).toEqual({
      id: "company-1",
    });

    expect(sessionMock).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);

    const [url, options] = fetcher.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(url).toBe(
      "http://localhost:3000/api/v1/companies/my",
    );

    expect(options.method).toBe("GET");

    const headers = new Headers(options.headers);

    expect(headers.get("Authorization")).toBe(
      "Bearer employer-token",
    );
  });

  it("uses the provided accessToken for POST without resolving session again", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ id: "company-1" }, 201),
    );

    const payload = {
      name: "CareerMatch Labs",
    };

    await apiClient.request(
      "POST",
      "/companies",
      {
        accessToken: "employer-token",
        body: payload,
        fetcher,
      },
    );

    expect(sessionMock).not.toHaveBeenCalled();

    const [, options] = fetcher.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(options.method).toBe("POST");

    expect(JSON.parse(String(options.body))).toEqual(
      payload,
    );

    expect(
      new Headers(options.headers).get("Authorization"),
    ).toBe("Bearer employer-token");
  });

  it("sends JSON body with POST", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ success: true }, 201),
    );

    await apiClient.post(
      "/students/me/profile",
      { fullName: "Student Test" },
      undefined,
      fetcher,
    );

    const [, options] = fetcher.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(options.method).toBe("POST");

    expect(
      JSON.parse(String(options.body)),
    ).toEqual({
      fullName: "Student Test",
    });

    const headers = new Headers(options.headers);

    expect(headers.get("Content-Type")).toBe(
      "application/json",
    );

    expect(headers.get("Authorization")).toBe(
      "Bearer test-token",
    );
  });

  it.each(["PUT", "PATCH", "DELETE"] as const)(
    "supports %s",
    async (method) => {
      const fetcher = vi.fn().mockResolvedValue(
        jsonResponse({ success: true }),
      );

      if (method === "PUT") {
        await apiClient.put(
          "/test",
          {},
          undefined,
          fetcher,
        );
      } else if (method === "PATCH") {
        await apiClient.patch(
          "/test",
          {},
          undefined,
          fetcher,
        );
      } else {
        await apiClient.delete(
          "/test",
          undefined,
          fetcher,
        );
      }

      expect(fetcher.mock.calls[0]?.[1]?.method).toBe(
        method,
      );
    },
  );

  it("does not override multipart Content-Type", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ id: "cv-1" }, 201),
    );

    const formData = new FormData();

    formData.append(
      "file",
      new Blob(["test"]),
      "test.pdf",
    );

    await apiClient.post(
      "/students/me/cvs",
      formData,
      undefined,
      fetcher,
    );

    const [, options] = fetcher.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(options.body).toBe(formData);

    const headers = new Headers(options.headers);

    expect(headers.has("Content-Type")).toBe(false);

    expect(headers.get("Authorization")).toBe(
      "Bearer test-token",
    );
  });

  it("handles 204 responses", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(null, { status: 204 }),
    );

    await expect(
      apiClient.delete(
        "/students/me/cvs/cv-1",
        undefined,
        fetcher,
      ),
    ).resolves.toBeNull();
  });

  it("normalizes HTTP errors", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          code: "PROFILE_VERSION_CONFLICT",
          message: "Profile has changed",
        },
        409,
      ),
    );

    await expect(
      apiClient.get(
        "/students/me/profile",
        undefined,
        fetcher,
      ),
    ).rejects.toMatchObject({
      failure: {
        status: 409,
        code: "PROFILE_VERSION_CONFLICT",
      },
    });
  });

  it("clears session after a 401 response", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse(
        { code: "AUTHENTICATION_REQUIRED" },
        401,
      ),
    );

    await expect(
      apiClient.get(
        "/students/me/profile",
        undefined,
        fetcher,
      ),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(clearSessionMock).toHaveBeenCalledTimes(1);
  });

  it("clears session after a 401 response when using a provided token", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse(
        { code: "AUTHENTICATION_REQUIRED" },
        401,
      ),
    );

    await expect(
      apiClient.request(
        "GET",
        "/companies/my",
        {
          accessToken: "employer-token",
          fetcher,
        },
      ),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(sessionMock).not.toHaveBeenCalled();
    expect(clearSessionMock).toHaveBeenCalledTimes(1);
  });

  it("normalizes network errors", async () => {
    const fetcher = vi.fn().mockRejectedValue(
      new TypeError("Network unavailable"),
    );

    await expect(
      apiClient.get(
        "/students/me/profile",
        undefined,
        fetcher,
      ),
    ).rejects.toMatchObject({
      failure: {
        status: 0,
        code: "NETWORK_ERROR",
      },
    });
  });

  it("rejects requests without authentication", async () => {
    sessionMock.mockResolvedValue({
      status: "unauthenticated",
    });

    const fetcher = vi.fn();

    await expect(
      apiClient.get(
        "/students/me/profile",
        undefined,
        fetcher,
      ),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(fetcher).not.toHaveBeenCalled();
  });
});
