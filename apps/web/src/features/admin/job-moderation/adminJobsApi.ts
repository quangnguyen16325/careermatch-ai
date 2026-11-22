import { getWorkspaceAccessToken } from "../../auth/workspaceSession";
import type {
  AdminJobDecisionStatus,
  AdminJobModerationPage,
  AdminJobModerationQuery,
  AdminModerationJob,
} from "./types";
import { validateAdminJobRejectionReason } from "./moderationRules";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(
  /\/+$/,
  "",
);

export class AdminJobsApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly outcomeUnknown: boolean;

  constructor(
    message: string,
    status: number,
    code?: string,
    outcomeUnknown = false,
  ) {
    super(message);
    this.name = "AdminJobsApiError";
    this.status = status;
    this.code = code;
    this.outcomeUnknown = outcomeUnknown;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAdminJobsPage(value: unknown): value is AdminJobModerationPage {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta))
    return false;
  const { total, page, pageSize, totalPages } = value.meta;
  return [total, page, pageSize, totalPages].every(
    (item) => typeof item === "number" && Number.isFinite(item),
  );
}

async function getErrorDetails(response: Response) {
  try {
    const body: unknown = await response.json();
    if (!isRecord(body)) return {};
    const code = typeof body.code === "string" ? body.code : undefined;
    const message = typeof body.message === "string" ? body.message : undefined;
    return { code, message };
  } catch {
    return {};
  }
}

export async function getAdminJobs(
  query: AdminJobModerationQuery,
  signal?: AbortSignal,
): Promise<AdminJobModerationPage> {
  const token = await getWorkspaceAccessToken();
  if (!token) {
    throw new AdminJobsApiError(
      "Your Admin session could not be verified. Sign in again and retry.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/admin/jobs?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new AdminJobsApiError(
      "Could not connect to the job moderation service.",
      0,
    );
  }

  if (!response.ok) {
    const details = await getErrorDetails(response);
    throw new AdminJobsApiError(
      details.message || "Could not load job moderation records.",
      response.status,
      details.code,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AdminJobsApiError("The job list response was invalid.", 200);
  }
  if (!isAdminJobsPage(body))
    throw new AdminJobsApiError("The job list response was invalid.", 200);
  return body;
}

export async function moderateAdminJob(
  jobId: string,
  status: AdminJobDecisionStatus,
  reason?: string,
): Promise<Omit<AdminModerationJob, "_count">> {
  const id = jobId.trim();
  if (!id) throw new AdminJobsApiError("A job ID is required.", 0);
  let normalizedReason = reason;
  if (status === "REJECTED") {
    const validation = validateAdminJobRejectionReason(reason ?? "");
    if (!validation.valid)
      throw new AdminJobsApiError(
        validation.message,
        400,
        "REJECTION_REASON_REQUIRED",
      );
    normalizedReason = validation.value;
  }

  const token = await getWorkspaceAccessToken();
  if (!token) {
    throw new AdminJobsApiError(
      "Your Admin session could not be verified. Sign in again and retry.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  let response: Response;
  try {
    response = await fetch(
      `${apiBaseUrl}/admin/jobs/${encodeURIComponent(id)}/moderate`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          ...(normalizedReason ? { reason: normalizedReason } : {}),
        }),
      },
    );
  } catch {
    throw new AdminJobsApiError(
      "The moderation request could not reach the server. Check the current job status before retrying.",
      0,
      undefined,
      true,
    );
  }

  if (!response.ok) {
    const details = await getErrorDetails(response);
    throw new AdminJobsApiError(
      details.message || "The moderation decision was not accepted.",
      response.status,
      details.code,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AdminJobsApiError(
      "The moderation response was invalid.",
      200,
      undefined,
      true,
    );
  }
  if (!isRecord(body) || body.id !== id || body.status !== status)
    throw new AdminJobsApiError(
      "The moderation response was invalid.",
      200,
      undefined,
      true,
    );
  return body as Omit<AdminModerationJob, "_count">;
}
