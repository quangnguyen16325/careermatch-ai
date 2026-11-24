import { getWorkspaceAccessToken } from "../../auth/workspaceSession";
import { adminReportStatuses } from "./apiTypes";
import type {
  AdminReportRecord,
  AdminReportsPage,
  AdminReportsQuery,
  AdminReportStatus,
  AdminReportTargetType,
  UpdateAdminReportStatusRequest,
} from "./apiTypes";
import { isAdminReportRecord, isAdminReportsPage, isRecord } from "./reportContract";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/+$/, "");
const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class AdminReportsApiError extends Error {
  readonly status: number | null;
  readonly code?: string;
  readonly outcomeUnknown: boolean;

  constructor(message: string, status: number | null, code?: string, outcomeUnknown = false) {
    super(message);
    this.name = "AdminReportsApiError";
    this.status = status;
    this.code = code;
    this.outcomeUnknown = outcomeUnknown;
  }
}

function readError(status: number, payload: unknown): AdminReportsApiError {
  const code = isRecord(payload) && typeof payload.code === "string" ? payload.code : undefined;
  const message = status === 401
    ? "Your session has expired. Sign in again to continue."
    : status === 403
      ? "You do not have permission to manage reports."
      : status === 404
        ? "This report could not be found. Refresh the list and try again."
        : status === 400
          ? "The report update was not accepted. Review the status and notes, then try again."
          : status === 429
            ? "Too many report requests. Wait a moment and try again."
            : status >= 500
              ? "Report management is temporarily unavailable. Try again shortly."
              : "The report request could not be completed.";
  return new AdminReportsApiError(message, status, code);
}

async function readJson(response: Response): Promise<unknown> {
  try { return await response.json(); } catch { return null; }
}

async function request<T>(
  path: string,
  init: RequestInit,
  validate: (value: unknown) => value is T,
): Promise<T> {
  let token: string;
  try {
    token = await getWorkspaceAccessToken();
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : null;
    throw new AdminReportsApiError(
      status === 401 ? "Your session has expired. Sign in again to continue." : "Your Admin session could not be verified. Try again.",
      status,
      status === 401 ? "AUTHENTICATION_REQUIRED" : "SESSION_UNAVAILABLE",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    const mutation = init.method === "PATCH";
    throw new AdminReportsApiError(
      mutation
        ? "The report update outcome is unknown because the connection failed. Refresh report data before retrying."
        : "Could not connect to report management. Check your connection and retry.",
      null,
      "NETWORK_ERROR",
      mutation,
    );
  }

  const payload = await readJson(response);
  if (!response.ok) throw readError(response.status, payload);
  if (!validate(payload)) {
    const mutation = init.method === "PATCH";
    throw new AdminReportsApiError(
      mutation
        ? "The service did not confirm the report update. Refresh report data before retrying."
        : "The report service returned an unexpected response. Refresh and try again.",
      response.status,
      "INVALID_RESPONSE",
      mutation,
    );
  }
  return payload;
}

function serializeAdminReportsQuery(query: AdminReportsQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.status) params.set("status", query.status);
  if (query.targetType) params.set("targetType", query.targetType);
  return params.toString();
}

function normalizeId(id: string): string {
  const normalized = id.trim();
  if (!uuidV4Pattern.test(normalized)) throw new AdminReportsApiError("A valid report ID is required.", 400, "INVALID_REPORT_ID");
  return normalized;
}

function getAdminReports(query: AdminReportsQuery, signal?: AbortSignal): Promise<AdminReportsPage> {
  const search = serializeAdminReportsQuery(query);
  return request(`/admin/reports${search ? `?${search}` : ""}`, { signal }, isAdminReportsPage);
}

async function getAdminReportDetails(id: string, signal?: AbortSignal): Promise<AdminReportRecord> {
  return request(`/admin/reports/${encodeURIComponent(normalizeId(id))}`, { signal }, isAdminReportRecord);
}

async function updateAdminReportStatus(
  id: string,
  update: UpdateAdminReportStatusRequest,
): Promise<AdminReportRecord> {
  const normalizedId = normalizeId(id);
  if (!adminReportStatuses.includes(update.status as AdminReportStatus)) {
    throw new AdminReportsApiError("Choose a supported report status.", 400, "INVALID_STATUS");
  }
  const resolutionNotes = update.resolutionNotes?.trim();
  const body = {
    status: update.status,
    ...(resolutionNotes ? { resolutionNotes } : {}),
  };
  return request(`/admin/reports/${encodeURIComponent(normalizedId)}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }, (value): value is AdminReportRecord => isAdminReportRecord(value) && value.id === normalizedId && value.status === update.status);
}

export {
  AdminReportsApiError,
  getAdminReportDetails,
  getAdminReports,
  serializeAdminReportsQuery,
  updateAdminReportStatus,
};
export type { AdminReportStatus, AdminReportTargetType };
