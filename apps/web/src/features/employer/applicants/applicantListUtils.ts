import type { Applicant, ApplicantStatus } from "./types";

export type ApplicantScoreBand = "all" | "high" | "mid" | "low" | "unavailable";
export type ApplicantSort = "newest" | "score-desc";

export type ApplicantListFilters = {
  query: string;
  status: ApplicantStatus | "all";
  scoreBand: ApplicantScoreBand;
  sort: ApplicantSort;
};

export function filterApplicants(
  applicants: readonly Applicant[],
  filters: ApplicantListFilters,
): Applicant[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return applicants
    .filter(
      (applicant) =>
        !query ||
        `${applicant.candidateName} ${applicant.candidateEmail}`
          .toLocaleLowerCase()
          .includes(query),
    )
    .filter(
      (applicant) =>
        filters.status === "all" || applicant.status === filters.status,
    )
    .filter((applicant) => {
      if (filters.scoreBand === "all") return true;
      if (filters.scoreBand === "unavailable")
        return applicant.matchScore === null;
      if (applicant.matchScore === null) return false;
      if (filters.scoreBand === "high") return applicant.matchScore >= 80;
      if (filters.scoreBand === "mid")
        return applicant.matchScore >= 60 && applicant.matchScore < 80;
      return applicant.matchScore < 60;
    })
    .sort((left, right) =>
      filters.sort === "score-desc"
        ? (right.matchScore ?? -1) - (left.matchScore ?? -1)
        : Date.parse(right.submittedAt) - Date.parse(left.submittedAt),
    );
}

export function paginateApplicants<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
) {
  const safePageSize =
    Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 1;
  const pageCount = Math.max(1, Math.ceil(items.length / safePageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (currentPage - 1) * safePageSize;
  return {
    items: items.slice(start, start + safePageSize),
    page: currentPage,
    pageCount,
    total: items.length,
  };
}
