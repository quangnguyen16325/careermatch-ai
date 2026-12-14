import { EMPLOYER_LANE_ORDER, type ApplicationLaneId } from "../../kanban/applicationStatus";
import type { ApplicantDataSource, ApplicantDataSourceQuery } from "./applicantDataSource";
import type { ApplicantListResult } from "./types";
import type { Applicant } from "./types";

export { EMPLOYER_LANE_ORDER };

export function mergeApplicantLanePages(existing: readonly Applicant[], incoming: readonly Applicant[]): Applicant[] {
  const merged = new Map(existing.map((applicant) => [applicant.applicationId, applicant]));
  for (const applicant of incoming) {
    if (!merged.has(applicant.applicationId)) merged.set(applicant.applicationId, applicant);
  }
  return [...merged.values()];
}

/** Each lane is a backend status-filtered page; counts and pagination stay server-owned. */
export function loadEmployerKanbanLane(
  source: ApplicantDataSource,
  jobId: string,
  status: ApplicationLaneId,
  page = 1,
  pageSize = 8,
  search = "",
  signal?: AbortSignal,
): Promise<ApplicantListResult | null> {
  const query: ApplicantDataSourceQuery = { status, page, pageSize, search };
  return source.listForJob(jobId, query, signal);
}
