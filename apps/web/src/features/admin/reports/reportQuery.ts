import type { AdminReportsQuery, AdminReportTargetType } from "./apiTypes";
import type { ReportStatus } from "../types";

type ReportListFilters = {
  page: number;
  limit: number;
  status: ReportStatus | "All statuses";
  targetType: AdminReportTargetType | "All types";
};

function toAdminReportsQuery(filters: ReportListFilters): AdminReportsQuery {
  return {
    page: filters.page,
    limit: filters.limit,
    ...(filters.status === "All statuses" ? {} : { status: filters.status.toUpperCase() as AdminReportsQuery["status"] }),
    ...(filters.targetType === "All types" ? {} : { targetType: filters.targetType }),
  };
}

export { toAdminReportsQuery };
export type { ReportListFilters };
