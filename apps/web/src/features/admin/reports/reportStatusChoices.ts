import { adminReportStatuses } from "./apiTypes";
import type { AdminReportStatus } from "./apiTypes";

function getReportStatusChoices(current: AdminReportStatus): AdminReportStatus[] {
  return adminReportStatuses.filter((status) => status !== current);
}

export { getReportStatusChoices };
