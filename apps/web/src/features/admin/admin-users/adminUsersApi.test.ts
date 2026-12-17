import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminUserDetails, getAdminUsers, serializeAdminUsersQuery, updateAdminUserStatus, AdminUsersApiError } from "./adminUsersApi";

const auth = vi.hoisted(() => ({ getWorkspaceAccessToken: vi.fn() }));
vi.mock("../../auth/workspaceSession", () => auth);

const user = {
  id: "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  email: "person@example.test",
  role: "EMPLOYER",
  status: "ACTIVE",
  emailVerified: true,
  createdAt: "2026-11-24T00:00:00.000Z",
  updatedAt: "2026-11-24T00:00:00.000Z",
  student: null,
  employer: null,
};

function response(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function requestUrl(fetchMock: ReturnType<typeof vi.fn>): URL {
  return new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
}

describe("Admin users API client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    auth.getWorkspaceAccessToken.mockResolvedValue("access-token");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("serializes supported filters, pagination and trimmed search", () => {
    expect(serializeAdminUsersQuery({ page: 2, limit: 25, role: "EMPLOYER", status: "SUSPENDED", search: " Avery " }))
      .toBe("page=2&limit=25&role=EMPLOYER&status=SUSPENDED&search=Avery");
  });

  it("loads the paginated users response with bearer auth", async () => {
    const payload = { items: [user], total: 1, page: 1, limit: 20, totalPages: 1 };
    fetchMock.mockResolvedValue(response(payload));
    await expect(getAdminUsers({ page: 1, limit: 20 })).resolves.toEqual(payload);
    expect(requestUrl(fetchMock).pathname + requestUrl(fetchMock).search)
      .toBe("/api/v1/admin/users?page=1&limit=20");
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      headers: { Authorization: "Bearer access-token" }, cache: "no-store",
    }));
  });

  it("loads details from the ID route", async () => {
    const payload = { ...user, auditLogs: [] };
    fetchMock.mockResolvedValue(response(payload));
    await expect(getAdminUserDetails(user.id)).resolves.toEqual(payload);
    expect(requestUrl(fetchMock).pathname).toBe(`/api/v1/admin/users/${user.id}`);
  });

  it("sends only supported status and the optional trimmed reason", async () => {
    const payload = { id: user.id, email: user.email, role: "EMPLOYER", status: "SUSPENDED", updatedAt: user.updatedAt };
    fetchMock.mockResolvedValue(response(payload));
    await updateAdminUserStatus(user.id, { status: "SUSPENDED", reason: "  Policy violation  " });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "PATCH",
      body: JSON.stringify({ status: "SUSPENDED", reason: "Policy violation" }),
    });
  });

  it("maps authorization and known moderation failures without exposing server details", async () => {
    fetchMock.mockResolvedValue(response({ code: "FORBIDDEN", message: "secret internals" }, 403));
    await expect(getAdminUsers({})).rejects.toMatchObject({ status: 403, message: "You do not have permission to manage accounts." });
    fetchMock.mockResolvedValue(response({ code: "CANNOT_SUSPEND_ADMIN", message: "secret internals" }, 400));
    await expect(updateAdminUserStatus(user.id, { status: "SUSPENDED" })).rejects.toMatchObject({
      status: 400, message: "Administrator accounts cannot be suspended.",
    });
  });

  it.each([
    [401, "AUTHENTICATION_REQUIRED", "Your session has expired. Sign in again to continue."],
    [404, "USER_NOT_FOUND", "This account could not be found. Refresh the list and try again."],
  ])("maps backend status %i to a safe user-facing error", async (status, code, message) => {
    fetchMock.mockResolvedValue(response({ code, message: "private backend details" }, status));
    await expect(getAdminUsers({})).rejects.toMatchObject({ status, code, message });
  });

  it("rejects an invalid account ID before making a detail request", async () => {
    await expect(getAdminUserDetails("   ")).rejects.toMatchObject({ code: "ACCOUNT_ID_REQUIRED" });
    await expect(getAdminUserDetails("not-a-uuid")).rejects.toMatchObject({ code: "INVALID_ACCOUNT_ID" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a mutation response that does not confirm the requested account and status", async () => {
    fetchMock.mockResolvedValue(response({ id: "11111111-1111-4111-8111-111111111111", email: user.email, role: "EMPLOYER", status: "ACTIVE", updatedAt: user.updatedAt }));
    await expect(updateAdminUserStatus(user.id, { status: "SUSPENDED" })).rejects.toMatchObject({
      code: "INVALID_RESPONSE", outcomeUnknown: true,
    });
  });

  it("rejects unsupported status before making a mutation request", async () => {
    await expect(updateAdminUserStatus(user.id, { status: "PENDING_VERIFICATION" as "ACTIVE" })).rejects.toMatchObject({
      code: "INVALID_STATUS",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marks network failures during mutation as having an unknown outcome", async () => {
    fetchMock.mockRejectedValue(new TypeError("network"));
    await expect(updateAdminUserStatus(user.id, { status: "SUSPENDED" })).rejects.toMatchObject({
      status: null, code: "NETWORK_ERROR", outcomeUnknown: true,
    } satisfies Partial<AdminUsersApiError>);
  });

  it("warns to refresh before retrying when the mutation outcome cannot be confirmed", async () => {
    fetchMock.mockRejectedValue(new TypeError("network"));
    await expect(updateAdminUserStatus(user.id, { status: "SUSPENDED" })).rejects.toMatchObject({
      message: expect.stringContaining("Refresh account data before retrying"), outcomeUnknown: true,
    });
  });

  it("preserves AbortError so canceled stale GET requests stay silent", async () => {
    const controller = new AbortController();
    const abort = new DOMException("Canceled", "AbortError");
    fetchMock.mockRejectedValue(abort);
    await expect(getAdminUsers({}, controller.signal)).rejects.toBe(abort);
  });
});
