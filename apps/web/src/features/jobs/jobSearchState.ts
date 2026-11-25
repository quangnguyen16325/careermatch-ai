export const JOB_WORK_MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;
export type JobWorkMode = (typeof JOB_WORK_MODES)[number];

export type JobSearchFilters = {
  search: string;
  location: string;
  workMode: JobWorkMode | "";
  categoryId: string;
  skillIds: string[];
};

export type JobSearchQuery = JobSearchFilters & { page: number };

export const EMPTY_JOB_SEARCH_FILTERS: JobSearchFilters = {
  search: "",
  location: "",
  workMode: "",
  categoryId: "",
  skillIds: [],
};

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validUuid(value: string): boolean {
  return uuidV4.test(value);
}

export function normalizeJobSearch(
  filters: JobSearchFilters,
  page = 1,
): JobSearchQuery {
  const workMode = JOB_WORK_MODES.includes(filters.workMode as JobWorkMode)
    ? (filters.workMode as JobWorkMode)
    : "";
  const skillIds = [...new Set(filters.skillIds.filter(validUuid))];
  return {
    search: filters.search.trim().slice(0, 200),
    location: filters.location.trim().slice(0, 160),
    workMode,
    categoryId: validUuid(filters.categoryId) ? filters.categoryId : "",
    skillIds,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function parseJobSearch(search: string): JobSearchQuery {
  const params = new URLSearchParams(search);
  const rawMode = params.get("workMode") ?? "";
  return normalizeJobSearch(
    {
      search: params.get("search") ?? "",
      location: params.get("location") ?? "",
      workMode: JOB_WORK_MODES.includes(rawMode as JobWorkMode)
        ? (rawMode as JobWorkMode)
        : "",
      categoryId: params.get("categoryId") ?? "",
      skillIds: (params.get("skillIds") ?? "").split(",").filter(Boolean),
    },
    Number(params.get("page") ?? 1),
  );
}

export function toJobSearchParams(
  query: JobSearchQuery,
  pageSize = 9,
): URLSearchParams {
  const normalized = normalizeJobSearch(query, query.page);
  const params = new URLSearchParams({
    page: String(normalized.page),
    pageSize: String(pageSize),
  });
  if (normalized.search) params.set("search", normalized.search);
  if (normalized.location) params.set("location", normalized.location);
  if (normalized.workMode) params.set("workMode", normalized.workMode);
  if (normalized.categoryId) params.set("categoryId", normalized.categoryId);
  if (normalized.skillIds.length)
    params.set("skillIds", normalized.skillIds.join(","));
  return params;
}

export function jobSearchUrl(
  student: boolean,
  query: JobSearchQuery,
  jobId?: string | null,
): string {
  const params = toJobSearchParams(query);
  if (student) params.set("section", "jobs");
  if (jobId) params.set("jobId", jobId);
  return `${student ? "/student" : "/jobs"}?${params.toString()}`;
}

export function sameJobSearch(
  left: JobSearchQuery,
  right: JobSearchQuery,
): boolean {
  return left.search === right.search
    && left.location === right.location
    && left.workMode === right.workMode
    && left.categoryId === right.categoryId
    && left.page === right.page
    && left.skillIds.length === right.skillIds.length
    && left.skillIds.every((id, index) => id === right.skillIds[index]);
}
