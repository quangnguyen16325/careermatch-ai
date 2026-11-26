import { getWorkspaceAccess } from "../auth/workspaceSession";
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
  const nullableString = (field: unknown) => field === null || typeof field === "string";
  return typeof value.id === "string" &&
    typeof value.name === "string" &&
    nullableString(value.description) &&
    nullableString(value.website) &&
    nullableString(value.location) &&
    nullableString(value.taxCode) &&
    ["PENDING", "VERIFIED", "REJECTED"].includes(String(value.verificationStatus)) &&
    nullableString(value.verifiedAt) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
}

function accessFailure(status: "unauthenticated" | "forbidden" | "unavailable") {
  const statusCode = status === "unauthenticated" ? 401 : status === "forbidden" ? 403 : 503;
  return new CompanyApiRequestError(normalizeCompanyApiFailure(statusCode, {
    code: status === "forbidden" ? "FORBIDDEN" : undefined,
  }));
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
        message: error.details?.length ? error.details.filter((item): item is string => typeof item === "string") : error.message,
        details: error.details,
      });
      if (method === "GET" && error.status === 404 && error.code === "COMPANY_NOT_FOUND") return null;
      throw new CompanyApiRequestError(failure);
    }
    throw new CompanyApiRequestError(normalizeCompanyApiFailure(0, null));
  }

  if (!isCompanyProfile(body)) {
    throw new CompanyApiRequestError(normalizeCompanyApiFailure(502, {
      code: "INVALID_COMPANY_RESPONSE",
    }));
  }
  return body;
}

function getMyCompanyProfile(fetcher?: typeof fetch) {
  return requestCompanyProfile("GET", undefined, fetcher);
}
function createMyCompanyProfile(payload: CreateCompanyRequest, fetcher?: typeof fetch) {
  return requestCompanyProfile("POST", payload, fetcher);
}
function updateMyCompanyProfile(payload: UpdateCompanyRequest, fetcher?: typeof fetch) {
  return requestCompanyProfile("PATCH", payload, fetcher);
}

export { CompanyApiRequestError, createMyCompanyProfile, getMyCompanyProfile, isCompanyProfile, updateMyCompanyProfile };
