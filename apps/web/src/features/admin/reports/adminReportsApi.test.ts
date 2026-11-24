import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminReportsApiError, getAdminReportDetails, getAdminReports, serializeAdminReportsQuery, updateAdminReportStatus } from "./adminReportsApi";
import type { AdminReportsQuery } from "./apiTypes";

const auth = vi.hoisted(() => ({ getWorkspaceAccessToken: vi.fn() }));
vi.mock("../../auth/workspaceSession", () => auth);

const report = {
  id: "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reporterId: "b8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  targetType: "JOB",
  targetId: "c8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reason: "Misleading role details",
  status: "OPEN",
  createdAt: "2026-11-24T12:00:00.000Z",
  resolvedAt: null,
};

function response(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function requestUrl(fetchMock: ReturnType<typeof vi.fn>): URL {
  return new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
}

describe("Admin reports API client", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    auth.getWorkspaceAccessToken.mockResolvedValue("admin-access-token");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("serializes only backend-supported filters and pagination", () => {
    expect(serializeAdminReportsQuery({ page: 2, limit: 40, status: "REVIEWING", targetType: "COMPANY" }))
      .toBe("page=2&limit=40&status=REVIEWING&targetType=COMPANY");
  });

  it("does not send frontend-only search or sort fields to the backend", () => {
    const query = { page: 1, limit: 20, search: "billing", sortBy: "createdAt" } as unknown as AdminReportsQuery;
    expect(serializeAdminReportsQuery(query)).toBe("page=1&limit=20");
  });

  it("loads paginated reports using bearer authentication", async () => {
    const payload = { items: [report], total: 1, page: 1, limit: 20, totalPages: 1 };
    fetchMock.mockResolvedValue(response(payload));
    await expect(getAdminReports({ page: 1, limit: 20 })).resolves.toEqual(payload);
    expect(requestUrl(fetchMock).pathname + requestUrl(fetchMock).search).toBe("/api/v1/admin/reports?page=1&limit=20");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ headers: { Authorization: "Bearer admin-access-token" }, cache: "no-store" });
  });

  it("loads report details from the ID route", async () => {
    fetchMock.mockResolvedValue(response(report));
    await expect(getAdminReportDetails(report.id)).resolves.toEqual(report);
    expect(requestUrl(fetchMock).pathname).toBe(`/api/v1/admin/reports/${report.id}`);
  });

  it("rejects malformed IDs before making a request", async () => {
    await expect(getAdminReportDetails("bad-id")).rejects.toMatchObject({ code: "INVALID_REPORT_ID" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes cancellation signals through to list requests", async () => {
    fetchMock.mockResolvedValue(response({ items: [], total: 0, page: 1, limit: 20, totalPages: 1 }));
    const controller = new AbortController();
    await getAdminReports({ page: 1, limit: 20 }, controller.signal);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ signal: controller.signal });
  });

  it("patches status and trimmed optional resolution notes", async () => {
    const updated = { ...report, status: "RESOLVED" };
    fetchMock.mockResolvedValue(response(updated));
    await expect(updateAdminReportStatus(report.id, { status: "RESOLVED", resolutionNotes: "  Reviewed and resolved  " })).resolves.toEqual(updated);
    expect(requestUrl(fetchMock).pathname).toBe(`/api/v1/admin/reports/${report.id}/status`);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "PATCH", body: JSON.stringify({ status: "RESOLVED", resolutionNotes: "Reviewed and resolved" }) });
  });

  it.each(["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] as const)("accepts the backend-supported status %s", async (status) => {
    fetchMock.mockResolvedValue(response({ ...report, status }));
    await expect(updateAdminReportStatus(report.id, { status })).resolves.toMatchObject({ status });
  });

  it("rejects an unsupported status before making a mutation request", async () => {
    await expect(updateAdminReportStatus(report.id, { status: "PENDING" as "OPEN" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not send an update when the report ID is malformed", async () => {
    await expect(updateAdminReportStatus("bad-id", { status: "RESOLVED" })).rejects.toMatchObject({ code: "INVALID_REPORT_ID" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps auth, permission and not-found failures to safe messages", async () => {
    fetchMock.mockResolvedValue(response({ code: "FORBIDDEN", message: "internal details" }, 403));
    await expect(getAdminReports({})).rejects.toMatchObject({ status: 403, message: "You do not have permission to manage reports." });
    fetchMock.mockResolvedValue(response({ code: "REPORT_NOT_FOUND" }, 404));
    await expect(getAdminReportDetails(report.id)).rejects.toMatchObject({ status: 404 });
  });

  it.each([
    [400, "The report update was not accepted. Review the status and notes, then try again."],
    [401, "Your session has expired. Sign in again to continue."],
    [403, "You do not have permission to manage reports."],
    [429, "Too many report requests. Wait a moment and try again."],
    [500, "Report management is temporarily unavailable. Try again shortly."],
  ])("maps HTTP %i to a safe retry message", async (status, message) => {
    fetchMock.mockResolvedValue(response({ message: "internal exception stack" }, status));
    await expect(getAdminReports({})).rejects.toMatchObject({ status, message, outcomeUnknown: false });
  });

  it("maps list network failures to a retryable non-mutation error", async () => {
    fetchMock.mockRejectedValue(new TypeError("network"));
    await expect(getAdminReports({})).rejects.toMatchObject({ status: null, code: "NETWORK_ERROR", outcomeUnknown: false });
  });

  it("marks mutation network failure as outcome unknown and preserves aborts", async () => {
    fetchMock.mockRejectedValue(new TypeError("network"));
    await expect(updateAdminReportStatus(report.id, { status: "DISMISSED" })).rejects.toMatchObject({ status: null, code: "NETWORK_ERROR", outcomeUnknown: true });
    const abort = new DOMException("Canceled", "AbortError");
    fetchMock.mockRejectedValue(abort);
    await expect(getAdminReports({}, new AbortController().signal)).rejects.toBe(abort);
  });

  it("rejects a response that does not confirm the requested status", async () => {
    fetchMock.mockResolvedValue(response(report));
    await expect(updateAdminReportStatus(report.id, { status: "RESOLVED" })).rejects.toMatchObject({ code: "INVALID_RESPONSE", outcomeUnknown: true });
  });

  it("exposes errors as the reports API error type", async () => {
    fetchMock.mockResolvedValue(response({ code: "VALIDATION_ERROR" }, 400));
    await expect(getAdminReports({})).rejects.toBeInstanceOf(AdminReportsApiError);
  });
});
