import type { AdminUser } from "../types";
import type { AdminUserRecord } from "./types";

function mapAdminUserRecord(record: AdminUserRecord): AdminUser {
  const employer = record.employer;
  const name = record.student?.fullName || employer?.company?.name || employer?.fullName || record.email;
  const registeredAt = record.createdAt.slice(0, 10);
  return {
    id: record.id,
    name,
    email: record.email,
    role: record.role === "STUDENT" ? "Student" : record.role === "EMPLOYER" ? "Employer" : "Admin",
    registeredAt,
    status: record.status === "ACTIVE" ? "Active" : record.status === "SUSPENDED" ? "Suspended" : "Pending",
    location: record.student?.location || "Not provided",
  };
}

export { mapAdminUserRecord };
