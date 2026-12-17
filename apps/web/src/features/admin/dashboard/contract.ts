import type { AdminDashboardMetrics, AdminDashboardRole } from "./types";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}

function hasCounts(
  value: unknown,
  keys: readonly string[],
): value is UnknownRecord {
  return isRecord(value) && keys.every((key) => isCount(value[key]));
}

function isRole(value: unknown): value is AdminDashboardRole {
  return value === "STUDENT" || value === "EMPLOYER" || value === "ADMIN";
}

function isActivity(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const actor = value.actor;
  const validActor =
    actor === null ||
    (isRecord(actor) &&
      typeof actor.id === "string" &&
      typeof actor.email === "string" &&
      isRole(actor.role));

  return (
    typeof value.id === "string" &&
    (value.actorId === null || typeof value.actorId === "string") &&
    typeof value.action === "string" &&
    typeof value.entity === "string" &&
    (value.entityId === null || typeof value.entityId === "string") &&
    value.metadata !== undefined &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    validActor
  );
}

function isAdminDashboardMetrics(
  value: unknown,
): value is AdminDashboardMetrics {
  if (!isRecord(value)) return false;
  const users = value.users;
  const companies = value.companies;
  const jobs = value.jobs;
  const applications = value.applications;
  const reports = value.reports;

  return (
    hasCounts(users, ["total", "active", "suspended", "pending"]) &&
    hasCounts(users.byRole, ["STUDENT", "EMPLOYER", "ADMIN"]) &&
    hasCounts(companies, ["total", "verified", "pending", "rejected"]) &&
    hasCounts(jobs, ["total", "published", "pendingApproval", "rejected"]) &&
    hasCounts(applications, ["total"]) &&
    hasCounts(applications.byStatus, [
      "SUBMITTED",
      "REVIEWING",
      "SHORTLISTED",
      "INTERVIEW",
      "ACCEPTED",
      "REJECTED",
    ]) &&
    hasCounts(reports, [
      "total",
      "open",
      "reviewing",
      "resolved",
      "dismissed",
    ]) &&
    Array.isArray(value.recentActivities) &&
    value.recentActivities.every(isActivity)
  );
}

export { isAdminDashboardMetrics };
