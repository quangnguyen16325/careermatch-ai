export type AdminDashboardRole = "STUDENT" | "EMPLOYER" | "ADMIN";

export type AdminDashboardActivity = {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  actor: {
    id: string;
    email: string;
    role: AdminDashboardRole;
  } | null;
};

export type AdminDashboardMetrics = {
  users: {
    total: number;
    active: number;
    suspended: number;
    pending: number;
    byRole: Record<AdminDashboardRole, number>;
  };
  companies: {
    total: number;
    verified: number;
    pending: number;
    rejected: number;
  };
  jobs: {
    total: number;
    published: number;
    pendingApproval: number;
    rejected: number;
  };
  applications: {
    total: number;
    byStatus: {
      SUBMITTED: number;
      REVIEWING: number;
      SHORTLISTED: number;
      INTERVIEW: number;
      ACCEPTED: number;
      REJECTED: number;
    };
  };
  reports: {
    total: number;
    open: number;
    reviewing: number;
    resolved: number;
    dismissed: number;
  };
  recentActivities: AdminDashboardActivity[];
};
