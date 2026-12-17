import { getWorkspaceAccessToken } from "../../auth/workspaceSession";
import {
  isAdminUserDetails,
  isAdminUsersPage,
  isAdminUserStatusUpdate,
  isRecord,
} from "./contract";
import type {
  AdminUserDetails,
  AdminUsersPage,
  AdminUsersQuery,
  AdminUserStatusUpdate,
  UpdateAdminUserStatusRequest,
} from "./types";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/+$/, "");
const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class AdminUsersApiError extends Error {
  readonly status: number | null;
  readonly code?: string;
  readonly outcomeUnknown: boolean;

  constructor(message: string, status: number | null, code?: string, outcomeUnknown = false) {
    super(message);
    this.name = "AdminUsersApiError";
    this.status = status;
    this.code = code;
    this.outcomeUnknown = outcomeUnknown;
  }
}

function readError(responseStatus: number, payload: unknown): AdminUsersApiError {
  const code = isRecord(payload) && typeof payload.code === "string" ? payload.code : undefined;
  const message = responseStatus === 401
    ? "Your session has expired. Sign in again to continue."
    : responseStatus === 403
      ? "You do not have permission to manage accounts."
      : responseStatus === 404
        ? "This account could not be found. Refresh the list and try again."
        : responseStatus === 400
          ? code === "CANNOT_SUSPEND_ADMIN"
            ? "Administrator accounts cannot be suspended."
            : code === "CANNOT_MODIFY_SELF_STATUS"
              ? "You cannot suspend your own administrator account."
              : "The account status change was not accepted. Review the account and try again."
          : responseStatus === 429
            ? "Too many account requests. Wait a moment and try again."
            : responseStatus >= 500
              ? "Account management is temporarily unavailable. Try again shortly."
              : "The account request could not be completed.";
  return new AdminUsersApiError(message, responseStatus, code);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}, isResponse: (value: unknown) => value is T): Promise<T> {
  let token: string;
  try {
    token = await getWorkspaceAccessToken();
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : null;
    throw new AdminUsersApiError(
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
    throw new AdminUsersApiError(
      init.method === "PATCH"
        ? "The status change outcome is unknown because the connection failed. Refresh account data before retrying."
        : "Could not connect to account management. Check your connection and retry.",
      null,
      "NETWORK_ERROR",
      init.method === "PATCH",
    );
  }

  const payload = await readJson(response);
  if (!response.ok) throw readError(response.status, payload);
  if (!isResponse(payload)) {
    throw new AdminUsersApiError(
      init.method === "PATCH"
        ? "The service did not confirm the status change. Refresh account data before retrying."
        : "The account service returned an unexpected response. Refresh and try again.",
      response.status,
      "INVALID_RESPONSE",
      init.method === "PATCH",
    );
  }
  return payload;
}

function serializeAdminUsersQuery(query: AdminUsersQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.search?.trim()) params.set("search", query.search.trim());
  return params.toString();
}

function getAdminUsers(query: AdminUsersQuery, signal?: AbortSignal): Promise<AdminUsersPage> {
  const search = serializeAdminUsersQuery(query);
  return request(`/admin/users${search ? `?${search}` : ""}`, { signal }, isAdminUsersPage);
}

function getAdminUserDetails(id: string, signal?: AbortSignal): Promise<AdminUserDetails> {
  const normalizedId = id.trim();
  if (!normalizedId) return Promise.reject(new AdminUsersApiError("An account ID is required.", 400, "ACCOUNT_ID_REQUIRED"));
  if (!uuidV4Pattern.test(normalizedId)) return Promise.reject(new AdminUsersApiError("The account ID is invalid.", 400, "INVALID_ACCOUNT_ID"));
  return request(`/admin/users/${encodeURIComponent(normalizedId)}`, { signal }, isAdminUserDetails).then((result) => {
    if (result.id !== normalizedId) throw new AdminUsersApiError("The account service returned details for a different account.", 200, "INVALID_RESPONSE");
    return result;
  });
}

function updateAdminUserStatus(id: string, body: UpdateAdminUserStatusRequest): Promise<AdminUserStatusUpdate> {
  const normalizedId = id.trim();
  if (!normalizedId) return Promise.reject(new AdminUsersApiError("An account ID is required.", 400, "ACCOUNT_ID_REQUIRED"));
  if (!uuidV4Pattern.test(normalizedId)) return Promise.reject(new AdminUsersApiError("The account ID is invalid.", 400, "INVALID_ACCOUNT_ID"));
  if (body.status !== "ACTIVE" && body.status !== "SUSPENDED") {
    return Promise.reject(new AdminUsersApiError("Choose a supported account status.", 400, "INVALID_STATUS"));
  }
  const reason = body.reason?.trim();
  const payload = { status: body.status, ...(reason ? { reason } : {}) };
  return request(
    `/admin/users/${encodeURIComponent(normalizedId)}/status`,
    { method: "PATCH", body: JSON.stringify(payload) },
    isAdminUserStatusUpdate,
  ).then((result) => {
    if (result.id !== normalizedId || result.status !== body.status) {
      throw new AdminUsersApiError(
        "The service response did not confirm the requested account status. Refresh account data before retrying.",
        200,
        "INVALID_RESPONSE",
        true,
      );
    }
    return result;
  });
}

export { getAdminUserDetails, getAdminUsers, serializeAdminUsersQuery, updateAdminUserStatus };
