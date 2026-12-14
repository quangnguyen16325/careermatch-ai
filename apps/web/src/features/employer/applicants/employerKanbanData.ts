import { EMPLOYER_LANE_ORDER, type ApplicationLaneId } from "../../kanban/applicationStatus";
import type { ApplicantDataSource, ApplicantDataSourceQuery } from "./applicantDataSource";
import type { ApplicantListResult } from "./types";

export { EMPLOYER_LANE_ORDER };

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
