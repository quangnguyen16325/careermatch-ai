import { getWorkspaceAccessToken } from "../../auth/workspaceSession";
import { isAdminDashboardMetrics } from "./contract";
import type { AdminDashboardMetrics } from "./types";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(
  /\/+$/,
  "",
);

export class AdminDashboardApiError extends Error {
  readonly status: number | null;
  readonly code?: string;

  constructor(message: string, status: number | null, code?: string) {
    super(message);
    this.name = "AdminDashboardApiError";
    this.status = status;
    this.code = code;
  }
}

function errorForStatus(
  status: number,
  payload: unknown,
): AdminDashboardApiError {
  const code =
    typeof payload === "object" &&
    payload !== null &&
    "code" in payload &&
    typeof payload.code === "string"
      ? payload.code
      : undefined;
  const message =
    status === 401
      ? "Your session has expired. Sign in again to continue."
      : status === 403
        ? "You do not have permission to view platform metrics."
        : status === 429
          ? "Dashboard requests are temporarily limited. Wait a moment and retry."
          : status >= 500
            ? "Platform metrics are temporarily unavailable. Try again shortly."
            : "Platform metrics could not be loaded. Retry the request.";
  return new AdminDashboardApiError(message, status, code);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function getDashboardResource(
  resource: "metrics" | "summary",
  signal?: AbortSignal,
): Promise<AdminDashboardMetrics> {
  let token: string;
  try {
    token = await getWorkspaceAccessToken();
  } catch (error) {
    const status =
      error instanceof Error &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : null;
    throw new AdminDashboardApiError(
      status === 401
        ? "Your session has expired. Sign in again to continue."
        : "Your Admin session could not be verified. Try again.",
      status,
      status === 401 ? "AUTHENTICATION_REQUIRED" : "SESSION_UNAVAILABLE",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/admin/dashboard/${resource}`, {
      method: "GET",
      cache: "no-store",
      signal,
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new AdminDashboardApiError(
      "Could not connect to platform metrics. Check your connection and retry.",
      null,
      "NETWORK_ERROR",
    );
  }

  const payload = await readJson(response);
  if (!response.ok) throw errorForStatus(response.status, payload);
  if (!isAdminDashboardMetrics(payload)) {
    throw new AdminDashboardApiError(
      "The dashboard service returned an unexpected response. Refresh and try again.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  return payload;
}

function getAdminDashboardMetrics(signal?: AbortSignal) {
  return getDashboardResource("metrics", signal);
}

function getAdminDashboardSummary(signal?: AbortSignal) {
  return getDashboardResource("summary", signal);
}

export { getAdminDashboardMetrics, getAdminDashboardSummary };
