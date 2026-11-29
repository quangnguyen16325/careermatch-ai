export type AdminUserRole = "STUDENT" | "EMPLOYER" | "ADMIN";
export type AdminUserAccountStatus =
  | "ACTIVE"
  | "SUSPENDED"
  | "PENDING_VERIFICATION";
export type AdminUserModerationStatus = "ACTIVE" | "SUSPENDED";

export type AdminUsersQuery = {
  page?: number;
  limit?: number;
  role?: AdminUserRole;
  status?: AdminUserAccountStatus;
  search?: string;
};

export type AdminUserRecord = {
  id: string;
  email: string;
  role: AdminUserRole;
  status: AdminUserAccountStatus;
  emailVerified: boolean | string | null;
  createdAt: string;
  updatedAt: string;
  student: {
    fullName: string;
    headline: string | null;
    location: string | null;
  } | null;
  employer: {
    fullName: string;
    position: string | null;
    company: { id: string; name: string; website: string | null } | null;
  } | null;
};

export type AdminUsersPage = {
  items: AdminUserRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type AdminUserAuditLog = {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
};

export type AdminUserDetails = Omit<AdminUserRecord, "student" | "employer"> & {
  student: Record<string, unknown> | null;
  employer: Record<string, unknown> | null;
  auditLogs: AdminUserAuditLog[];
};

export type UpdateAdminUserStatusRequest = {
  status: AdminUserModerationStatus;
  reason?: string;
};

export type AdminUserStatusUpdate = {
  id: string;
  email: string;
  role: AdminUserRole;
  status: AdminUserModerationStatus;
  updatedAt: string;
};
