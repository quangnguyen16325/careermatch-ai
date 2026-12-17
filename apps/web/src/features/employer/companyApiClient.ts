import { getWorkspaceAccess } from "../auth/workspaceSession";
import { API_BASE_URL } from "../../shared/api/apiConfig";
import { apiClient } from "../../shared/api/apiClient";
import { ApiError } from "../../shared/api/apiError";
import {
  normalizeCompanyApiFailure,
  type CompanyApiFailure,
  type CompanyApiProfile,
  type CreateCompanyRequest,
  type UpdateCompanyRequest,
} from "./companyApi";

class CompanyApiRequestError extends Error {
  readonly failure: CompanyApiFailure;
  constructor(failure: CompanyApiFailure) {
    super(failure.message);
    this.name = "CompanyApiRequestError";
    this.failure = failure;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCompanyProfile(value: unknown): value is CompanyApiProfile {
  if (!isRecord(value)) return false;
  const nullableString = (field: unknown) =>
    field === undefined || field === null || typeof field === "string";
  const nullableNumber = (field: unknown) =>
    field === undefined || field === null || typeof field === "number";
  const optionalStringArray = (field: unknown) =>
    field === undefined ||
    (Array.isArray(field) && field.every((item) => typeof item === "string"));

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.description === null || typeof value.description === "string") &&
    (value.website === null || typeof value.website === "string") &&
    (value.location === null || typeof value.location === "string") &&
    (value.taxCode === null || typeof value.taxCode === "string") &&
    nullableString(value.tagline) &&
    nullableString(value.address) &&
    nullableString(value.industry) &&
    nullableString(value.companySize) &&
    nullableNumber(value.foundedYear) &&
    nullableString(value.contactEmail) &&
    nullableString(value.contactPhone) &&
    nullableString(value.logoUrl) &&
    nullableString(value.coverUrl) &&
    optionalStringArray(value.benefits) &&
    optionalStringArray(value.techStack) &&
    ["PENDING", "VERIFIED", "REJECTED"].includes(
      String(value.verificationStatus),
    ) &&
    (value.verifiedAt === null || typeof value.verifiedAt === "string") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function accessFailure(
  status: "unauthenticated" | "forbidden" | "unavailable",
) {
  const statusCode =
    status === "unauthenticated" ? 401 : status === "forbidden" ? 403 : 503;
  return new CompanyApiRequestError(
    normalizeCompanyApiFailure(statusCode, {
      code: status === "forbidden" ? "FORBIDDEN" : undefined,
    }),
  );
}

async function requestCompanyProfile(
  method: "GET" | "POST" | "PATCH",
  payload?: CreateCompanyRequest | UpdateCompanyRequest,
  fetcher?: typeof fetch,
): Promise<CompanyApiProfile | null> {
  const session = await getWorkspaceAccess();
  if (session.status !== "authenticated") throw accessFailure(session.status);
  if (session.role !== "EMPLOYER") throw accessFailure("forbidden");

  const endpoint = method === "POST" ? "/companies" : "/companies/my";
  let body: unknown;
  try {
    body = await apiClient.request<unknown>(method, endpoint, {
      accessToken: session.accessToken,
      ...(payload ? { body: payload } : {}),
      ...(fetcher ? { fetcher } : {}),
    });
  } catch (error) {
    if (error instanceof ApiError) {
      const failure = normalizeCompanyApiFailure(error.status, {
        code: error.code,
        message: error.details?.length
          ? error.details.filter((item): item is string => typeof item === "string")
          : error.message,
        details: error.details,
      });
      if (
        method === "GET" &&
        error.status === 404 &&
        error.code === "COMPANY_NOT_FOUND"
      )
        return null;
      throw new CompanyApiRequestError(failure);
    }
    throw new CompanyApiRequestError(normalizeCompanyApiFailure(0, null));
  }

  if (!isCompanyProfile(body)) {
    throw new CompanyApiRequestError(
      normalizeCompanyApiFailure(502, {
        code: "INVALID_COMPANY_RESPONSE",
      }),
    );
  }
  return body;
}

async function uploadMyCompanyMedia(
  kind: "logo" | "cover",
  file: File,
  fetcher: typeof fetch = fetch,
): Promise<CompanyApiProfile> {
  const session = await getWorkspaceAccess();
  if (session.status !== "authenticated") throw accessFailure(session.status);
  if (session.role !== "EMPLOYER") throw accessFailure("forbidden");

  const formData = new FormData();
  formData.append("file", file);

  let response: Response;
  try {
    response = await fetcher(`${API_BASE_URL}/companies/my/media/${kind}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: formData,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new CompanyApiRequestError(normalizeCompanyApiFailure(0, null));
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw new CompanyApiRequestError(
      normalizeCompanyApiFailure(response.status, body),
    );
  }
  if (!isCompanyProfile(body)) {
    throw new CompanyApiRequestError(
      normalizeCompanyApiFailure(502, { code: "INVALID_COMPANY_RESPONSE" }),
    );
  }
  return body;
}

async function deleteMyCompanyMedia(
  kind: "logo" | "cover",
  fetcher: typeof fetch = fetch,
): Promise<CompanyApiProfile> {
  const session = await getWorkspaceAccess();
  if (session.status !== "authenticated") throw accessFailure(session.status);
  if (session.role !== "EMPLOYER") throw accessFailure("forbidden");

  let body: unknown;
  try {
    body = await apiClient.request<unknown>(
      "DELETE",
      `/companies/my/media/${kind}`,
      {
        accessToken: session.accessToken,
        fetcher,
      },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      throw new CompanyApiRequestError(
        normalizeCompanyApiFailure(error.status, {
          code: error.code,
          message: error.message,
          details: error.details,
        }),
      );
    }
    throw new CompanyApiRequestError(normalizeCompanyApiFailure(0, null));
  }

  if (!isCompanyProfile(body)) {
    throw new CompanyApiRequestError(
      normalizeCompanyApiFailure(502, { code: "INVALID_COMPANY_RESPONSE" }),
    );
  }
  return body;
}

function getMyCompanyProfile(fetcher?: typeof fetch) {
  return requestCompanyProfile("GET", undefined, fetcher);
}
function createMyCompanyProfile(
  payload: CreateCompanyRequest,
  fetcher?: typeof fetch,
) {
  return requestCompanyProfile("POST", payload, fetcher);
}
function updateMyCompanyProfile(
  payload: UpdateCompanyRequest,
  fetcher?: typeof fetch,
) {
  return requestCompanyProfile("PATCH", payload, fetcher);
}

export {
  CompanyApiRequestError,
  createMyCompanyProfile,
  deleteMyCompanyMedia,
  getMyCompanyProfile,
  isCompanyProfile,
  updateMyCompanyProfile,
  uploadMyCompanyMedia,
};
