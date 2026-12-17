import { adminReportStatuses, adminReportTargetTypes } from "./apiTypes";
import type { AdminReportRecord, AdminReportsPage } from "./apiTypes";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isDateTime(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && !Number.isNaN(Date.parse(value));
}

function isAdminReportRecord(value: unknown): value is AdminReportRecord {
  return isRecord(value) &&
    isUuid(value.id) &&
    isUuid(value.reporterId) &&
    typeof value.targetType === "string" && adminReportTargetTypes.includes(value.targetType as AdminReportRecord["targetType"]) &&
    typeof value.targetId === "string" && value.targetId.length > 0 &&
    typeof value.reason === "string" &&
    typeof value.status === "string" && adminReportStatuses.includes(value.status as AdminReportRecord["status"]) &&
    isDateTime(value.createdAt) &&
    (value.resolvedAt === null || isDateTime(value.resolvedAt));
}

function isAdminReportsPage(value: unknown): value is AdminReportsPage {
  return isRecord(value) &&
    Array.isArray(value.items) && value.items.every(isAdminReportRecord) &&
    Number.isInteger(value.total) && Number(value.total) >= 0 &&
    Number.isInteger(value.page) && Number(value.page) >= 1 &&
    Number.isInteger(value.limit) && Number(value.limit) >= 1 &&
    Number.isInteger(value.totalPages) && Number(value.totalPages) >= 1;
}

export { isAdminReportRecord, isAdminReportsPage, isRecord, isUuid };
