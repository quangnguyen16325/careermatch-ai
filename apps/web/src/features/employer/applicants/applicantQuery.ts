import type { ApplicantStatus } from "./types";

export type ApplicantApiQuery = {
  jobId?: string;
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ApplicantStatus | "all";
};

export type NormalizedApplicantApiQuery = {
  jobId?: string;
  page: number;
  pageSize: number;
  search?: string;
  status?: ApplicantStatus;
};

/** Normalizes inputs to the bounds and semantics accepted by QueryJobApplicationsDto. */
export function normalizeApplicantApiQuery(
  input: ApplicantApiQuery,
): NormalizedApplicantApiQuery {
  const page = Number.isInteger(input.page) && (input.page ?? 0) > 0
    ? input.page!
    : 1;
  const pageSize = Number.isInteger(input.pageSize) && (input.pageSize ?? 0) > 0
    ? Math.min(input.pageSize!, 50)
    : 10;
  const search = input.search?.trim() ?? "";

  if (search.length > 100) {
    throw new RangeError("Applicant search must be 100 characters or fewer.");
  }

  const jobId = input.jobId?.trim() ?? "";
  return {
    ...(jobId ? { jobId } : {}),
    page,
    pageSize,
    ...(search ? { search } : {}),
    ...(input.status && input.status !== "all"
      ? { status: input.status }
      : {}),
  };
}

export function serializeApplicantApiQuery(
  input: ApplicantApiQuery,
): URLSearchParams {
  const query = normalizeApplicantApiQuery(input);
  const params = new URLSearchParams();
  if (query.jobId) params.set("jobId", query.jobId);
  params.set("page", String(query.page));
  params.set("pageSize", String(query.pageSize));
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  return params;
}
