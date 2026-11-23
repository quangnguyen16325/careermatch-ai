import type { AccountStatus, AdminRole } from "../types";
import type { AdminUserAccountStatus, AdminUserRole, AdminUsersQuery } from "./types";

type AdminUsersFilters = {
  page: number;
  limit: number;
  role: AdminRole | "All roles";
  status: AccountStatus | "All statuses";
  search: string;
};

function toAdminUsersQuery(filters: AdminUsersFilters): AdminUsersQuery {
  const role: AdminUserRole | undefined = filters.role === "All roles"
    ? undefined
    : filters.role === "Student" ? "STUDENT" : filters.role === "Employer" ? "EMPLOYER" : "ADMIN";
  const status: AdminUserAccountStatus | undefined = filters.status === "All statuses"
    ? undefined
    : filters.status === "Active" ? "ACTIVE" : filters.status === "Suspended" ? "SUSPENDED" : "PENDING_VERIFICATION";
  return {
    page: Number.isInteger(filters.page) && filters.page > 0 ? filters.page : 1,
    limit: Number.isInteger(filters.limit) && filters.limit > 0 ? Math.min(filters.limit, 100) : 20,
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
  };
}

export { toAdminUsersQuery };
export type { AdminUsersFilters };
