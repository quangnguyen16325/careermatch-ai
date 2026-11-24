export const adminReportStatuses = ["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] as const;
export type AdminReportStatus = (typeof adminReportStatuses)[number];

export const adminReportTargetTypes = ["JOB", "COMPANY", "USER"] as const;
export type AdminReportTargetType = (typeof adminReportTargetTypes)[number];

/** Fields returned by the Admin Reports endpoints (Prisma Report JSON shape). */
export type AdminReportRecord = {
  id: string;
  reporterId: string;
  targetType: AdminReportTargetType;
  targetId: string;
  reason: string;
  status: AdminReportStatus;
  createdAt: string;
  resolvedAt: string | null;
};

export type AdminReportsQuery = {
  page?: number;
  limit?: number;
  status?: AdminReportStatus;
  targetType?: AdminReportTargetType;
};

export type AdminReportsPage = {
  items: AdminReportRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type UpdateAdminReportStatusRequest = {
  status: AdminReportStatus;
  resolutionNotes?: string;
};
