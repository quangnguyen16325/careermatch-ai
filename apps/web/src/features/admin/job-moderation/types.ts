export const ADMIN_JOB_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "PUBLISHED",
  "REJECTED",
  "CLOSED",
] as const;

export type AdminJobStatus = (typeof ADMIN_JOB_STATUSES)[number];
export type AdminJobDecisionStatus = "PUBLISHED" | "REJECTED" | "CLOSED";
export type AdminJobAction = "approve" | "reject" | "close";

export type AdminJobSkill = {
  skillId: string;
  required: boolean;
  weight: number;
  skill: { id: string; name: string };
};

export type AdminModerationJob = {
  id: string;
  title: string;
  description: string;
  salary?: string | null;
  employmentType?: string | null;
  experienceLevel?: string | null;
  requirements?: string | null;
  benefits?: string | null;

  location: string | null;
  workMode: string | null;
  status: AdminJobStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  company: {
    id: string;
    name: string;
    verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  };
  category: { id: string; name: string } | null;
  skills: AdminJobSkill[];
  _count: { applications: number };
};

export type AdminJobModerationMeta = {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type AdminJobModerationPage = {
  data: AdminModerationJob[];
  meta: AdminJobModerationMeta;
};

export type AdminJobModerationQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: AdminJobStatus;
  companyId?: string;
};

export type AdminJobModerationLoadState =
  | { status: "loading" }
  | { status: "success"; page: AdminJobModerationPage }
  | { status: "empty"; page: AdminJobModerationPage }
  | { status: "error"; message: string };
