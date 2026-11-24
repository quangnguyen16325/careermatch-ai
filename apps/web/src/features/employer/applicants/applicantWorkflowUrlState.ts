import type { ApplicantStatus } from "./types";
import type {
  ApplicantListFilters,
  ApplicantScoreBand,
} from "./applicantListUtils";

const statuses: readonly ApplicantStatus[] = [
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
];
const scoreBands: readonly ApplicantScoreBand[] = [
  "all",
  "high",
  "mid",
  "low",
  "unavailable",
];

export type ApplicantWorkflowUrlState = {
  jobId: string;
  filters: ApplicantListFilters;
  page: number;
};

export function parseApplicantWorkflowUrlState(
  search: string,
): ApplicantWorkflowUrlState {
  const params = new URLSearchParams(search);
  const status = params.get("status");
  const scoreBand = params.get("scoreBand");
  const sort = params.get("sort");
  const query = params.get("search")?.trim() ?? "";
  const requestedPage = Number(params.get("page"));

  return {
    jobId: params.get("jobId")?.trim() ?? "",
    filters: {
      query: query.length <= 100 ? query : "",
      status:
        status === "all" || (status && statuses.includes(status as ApplicantStatus))
          ? (status as ApplicantListFilters["status"])
          : "all",
      scoreBand: scoreBands.includes(scoreBand as ApplicantScoreBand)
        ? (scoreBand as ApplicantScoreBand)
        : "all",
      sort: sort === "score-desc" ? "score-desc" : "newest",
    },
    page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  };
}

export function serializeApplicantWorkflowUrlState(
  state: ApplicantWorkflowUrlState,
): string {
  const params = new URLSearchParams();
  if (state.jobId) params.set("jobId", state.jobId);
  if (state.filters.query.trim()) params.set("search", state.filters.query.trim());
  if (state.filters.status !== "all") params.set("status", state.filters.status);
  if (state.filters.scoreBand !== "all") params.set("scoreBand", state.filters.scoreBand);
  if (state.filters.sort !== "newest") params.set("sort", state.filters.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}
