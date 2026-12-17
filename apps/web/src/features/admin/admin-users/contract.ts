import type {
  AdminUserDetails,
  AdminUserAccountStatus,
  AdminUserRecord,
  AdminUserRole,
  AdminUsersPage,
  AdminUserStatusUpdate,
} from "./types";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRole(value: unknown): value is AdminUserRole {
  return value === "STUDENT" || value === "EMPLOYER" || value === "ADMIN";
}

function isAccountStatus(value: unknown): value is AdminUserAccountStatus {
  return value === "ACTIVE" || value === "SUSPENDED" || value === "PENDING_VERIFICATION";
}

function isNullableRecord(value: unknown): value is UnknownRecord | null {
  return value === null || isRecord(value);
}

function isEmailVerifiedValue(value: unknown): value is boolean | string | null {
  return typeof value === "boolean" || typeof value === "string" || value === null;
}

function isAdminUserRecord(value: unknown): value is AdminUserRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    isRole(value.role) &&
    isAccountStatus(value.status) &&
    isEmailVerifiedValue(value.emailVerified) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    isNullableRecord(value.student) &&
    isNullableRecord(value.employer)
  );
}

function isAdminUsersPage(value: unknown): value is AdminUsersPage {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isAdminUserRecord) &&
    Number.isInteger(value.total) &&
    Number(value.total) >= 0 &&
    Number.isInteger(value.page) &&
    Number(value.page) >= 1 &&
    Number.isInteger(value.limit) &&
    Number(value.limit) >= 1 &&
    Number.isInteger(value.totalPages) &&
    Number(value.totalPages) >= 1
  );
}

function isAdminUserStatusUpdate(value: unknown): value is AdminUserStatusUpdate {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    isRole(value.role) &&
    (value.status === "ACTIVE" || value.status === "SUSPENDED") &&
    typeof value.updatedAt === "string"
  );
}

function isAdminUserDetails(value: unknown): value is AdminUserDetails {
  if (!isAdminUserRecord(value)) return false;
  const details = value as unknown as AdminUserDetails;
  if (!Array.isArray(details.auditLogs)) return false;
  return details.auditLogs.every(
    (entry) =>
      isRecord(entry) &&
      typeof entry.id === "string" &&
      (entry.actorId === null || typeof entry.actorId === "string") &&
      typeof entry.action === "string" &&
      typeof entry.entity === "string" &&
      (entry.entityId === null || typeof entry.entityId === "string") &&
      typeof entry.createdAt === "string",
  );
}

export { isAdminUserDetails, isAdminUserRecord, isAdminUsersPage, isAdminUserStatusUpdate, isRecord };
