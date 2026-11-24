import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AdminDashboardApiError,
  getAdminDashboardMetrics,
  getAdminDashboardSummary,
} from "./adminDashboardApi";

const auth = vi.hoisted(() => ({ getWorkspaceAccessToken: vi.fn() }));
vi.mock("../../auth/workspaceSession", () => auth);

const payload = {
  users: {
    total: 2,
    active: 2,
    suspended: 0,
    pending: 0,
    byRole: { STUDENT: 1, EMPLOYER: 0, ADMIN: 1 },
  },
  companies: { total: 0, verified: 0, pending: 0, rejected: 0 },
  jobs: { total: 0, published: 0, pendingApproval: 0, rejected: 0 },
  applications: {
    total: 0,
    byStatus: {
      SUBMITTED: 0,
      REVIEWING: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      ACCEPTED: 0,
      REJECTED: 0,
    },
  },
  reports: { total: 0, open: 0, reviewing: 0, resolved: 0, dismissed: 0 },
  recentActivities: [],
};

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function requestUrl(fetchMock: ReturnType<typeof vi.fn>): URL {
  return new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
}

describe("Admin dashboard API client", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    auth.getWorkspaceAccessToken.mockResolvedValue("admin-token");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("loads metrics with the Admin bearer token and no-store caching", async () => {
    fetchMock.mockResolvedValue(response(payload));
    await expect(getAdminDashboardMetrics()).resolves.toEqual(payload);
    expect(requestUrl(fetchMock).pathname).toBe(
      "/api/v1/admin/dashboard/metrics",
    );
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      cache: "no-store",
      headers: { Authorization: "Bearer admin-token" },
    });
  });

  it("supports the backend summary alias without changing its response contract", async () => {
    fetchMock.mockResolvedValue(response(payload));
    await expect(getAdminDashboardSummary()).resolves.toEqual(payload);
    expect(requestUrl(fetchMock).pathname).toBe(
      "/api/v1/admin/dashboard/summary",
    );
  });

  it("passes AbortSignal to the request and preserves cancellation", async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValue(response(payload));
    await getAdminDashboardMetrics(controller.signal);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      signal: controller.signal,
    });
    const abort = new DOMException("Canceled", "AbortError");
    fetchMock.mockRejectedValue(abort);
    await expect(getAdminDashboardMetrics(controller.signal)).rejects.toBe(
      abort,
    );
  });

  it.each([
    [401, "Your session has expired. Sign in again to continue."],
    [403, "You do not have permission to view platform metrics."],
    [
      429,
      "Dashboard requests are temporarily limited. Wait a moment and retry.",
    ],
    [500, "Platform metrics are temporarily unavailable. Try again shortly."],
  ])("maps HTTP %i to a safe user-facing error", async (status, message) => {
    fetchMock.mockResolvedValue(
      response({ code: "FORBIDDEN", message: "internal details" }, status),
    );
    await expect(getAdminDashboardMetrics()).rejects.toMatchObject({
      status,
      message,
    });
  });

  it("maps network and invalid payload failures without exposing server internals", async () => {
    fetchMock.mockRejectedValue(new TypeError("network details"));
    await expect(getAdminDashboardMetrics()).rejects.toMatchObject({
      status: null,
      code: "NETWORK_ERROR",
    });
    fetchMock.mockResolvedValue(
      response({ users: { total: -1, detail: "secret" } }),
    );
    await expect(getAdminDashboardMetrics()).rejects.toBeInstanceOf(
      AdminDashboardApiError,
    );
    await expect(getAdminDashboardMetrics()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("does not call the API when the workspace session cannot be verified", async () => {
    auth.getWorkspaceAccessToken.mockRejectedValueOnce(
      Object.assign(new Error("private"), { status: 401 }),
    );
    await expect(getAdminDashboardMetrics()).rejects.toMatchObject({
      status: 401,
      code: "AUTHENTICATION_REQUIRED",
      message: "Your session has expired. Sign in again to continue.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
