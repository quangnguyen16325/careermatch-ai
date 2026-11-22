import { getWorkspaceAccessToken, WorkspaceSessionError } from "../../auth/workspaceSession";
import type {
  CareerCategory,
  CatalogApiError,
  CatalogSkill,
  CreateCategoryInput,
  CreateSkillInput,
  UpdateCategoryInput,
} from "./types";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(
  /\/+$/,
  "",
);

type ApiErrorBody = {
  code?: unknown;
};

export class CatalogRequestError extends Error implements CatalogApiError {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = "CatalogRequestError";
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function apiError(response: Response, body: unknown): CatalogRequestError {
  const record = isRecord(body) ? (body as ApiErrorBody) : {};
  const code = typeof record.code === "string" ? record.code : undefined;
  const safeMessages: Record<string, string> = {
    CATEGORY_NAME_EXISTS: "A category with this name already exists.",
    CATEGORY_IN_USE:
      "This category is assigned to existing jobs and cannot be deleted.",
    CATEGORY_NOT_FOUND:
      "This category no longer exists. Refresh the list and try again.",
    SKILL_IN_USE: "This skill is linked to a job, student profile or CV analysis and cannot be deleted.",
    SKILL_NOT_FOUND: "This skill no longer exists. Reload the catalog.",
    SKILL_NAME_EXISTS: "A skill with this name already exists.",
    AUTHENTICATION_REQUIRED:
      "Your session has expired. Sign in again to continue.",
    FORBIDDEN: "You do not have permission to manage catalog items.",
  };
  const fallback =
    response.status === 401
      ? "Your session has expired. Sign in again to continue."
      : response.status === 403
        ? "You do not have permission to manage catalog items."
        : response.status >= 500
          ? "The catalog service is unavailable. Try again later."
          : "The request could not be completed. Check the submitted information and try again.";
  return new CatalogRequestError(
    (code && safeMessages[code]) || fallback,
    response.status,
    code,
  );
}

async function getAccessToken(): Promise<string> {
  try { return await getWorkspaceAccessToken(); }
  catch(error) { throw new CatalogRequestError("Your session could not be verified. Sign in or try again.", error instanceof WorkspaceSessionError ? error.status ?? undefined : undefined); }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new CatalogRequestError("Could not connect to the catalog service.");
  }
  const body = await readJson(response);
  if (!response.ok) throw apiError(response, body);
  return body as T;
}

function searchQuery(search: string): string {
  const query = search.trim();
  return query ? `?search=${encodeURIComponent(query)}` : "";
}

export const catalogApi = {
  listSkills(search = "", signal?: AbortSignal): Promise<CatalogSkill[]> {
    return request(
      `/skills${searchQuery(search)}${search.trim() ? "&" : "?"}limit=100`,
      { signal },
    );
  },
  createSkill(input: CreateSkillInput): Promise<CatalogSkill> {
    return request("/admin/skills", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  updateSkill(id: string, input: CreateSkillInput): Promise<CatalogSkill> {
    return request(`/admin/skills/${encodeURIComponent(id)}`, {method:"PATCH", body:JSON.stringify(input)});
  },
  deleteSkill(id: string): Promise<{success:boolean}> {
    return request(`/admin/skills/${encodeURIComponent(id)}`, {method:"DELETE"});
  },
  listCategories(signal?: AbortSignal): Promise<CareerCategory[]> {
    return request("/categories", { signal });
  },
  createCategory(input: CreateCategoryInput): Promise<CareerCategory> {
    return request("/admin/categories", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  updateCategory(
    id: string,
    input: UpdateCategoryInput,
  ): Promise<CareerCategory> {
    return request(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },
  deleteCategory(id: string): Promise<{ success: boolean; message: string }> {
    return request(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
