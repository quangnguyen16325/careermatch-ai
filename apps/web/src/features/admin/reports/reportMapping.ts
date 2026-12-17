import type { AdminReportRecord } from "./apiTypes";
import type { AdminReport, ReportStatus, ReportTargetType } from "../types";

const statusLabels: Record<AdminReportRecord["status"], ReportStatus> = {
  OPEN: "Open",
  REVIEWING: "Reviewing",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};

const targetLabels: Record<AdminReportRecord["targetType"], ReportTargetType> = {
  JOB: "Job",
  COMPANY: "Company",
  USER: "User",
};

function mapAdminReport(record: AdminReportRecord): AdminReport {
  return {
    id: record.id,
    reporter: record.reporterId,
    reporterEmail: "",
    targetType: targetLabels[record.targetType],
    targetLabel: record.targetId,
    reason: record.reason,
    details: "",
    submittedAt: record.createdAt,
    status: statusLabels[record.status],
    history: [],
  };
}

export { mapAdminReport };
