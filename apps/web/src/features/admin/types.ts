export type AdminSection =
  | "Dashboard"
  | "Users"
  | "Company verification"
  | "Job moderation"
  | "Reports"
  | "Skills"
  | "Career categories";

export type AdminRole = "Student" | "Employer" | "Admin";
export type AccountStatus = "Active" | "Suspended" | "Pending";
export type ModerationStatus = "Pending" | "Approved" | "Rejected" | "Flagged";
export type ReportStatus = "Open" | "Reviewing" | "Resolved" | "Dismissed";
export type ReportTargetType = "Job" | "Company" | "User" | "Account";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  registeredAt: string;
  status: AccountStatus;
  location: string;
};

export type ModerationJob = {
  id: string;
  title: string;
  company: string;
  employer: string;
  submittedAt: string;
  deadline: string;
  status: ModerationStatus;
  location: string;
  employmentType: string;
  salary: string;
  description: string;
  requirements: string;
  moderationReason: string;
};

export type ReportHistoryEntry = {
  status: ReportStatus;
  date: string;
  note: string;
};

export type AdminReport = {
  id: string;
  reporter: string;
  reporterEmail: string;
  targetType: ReportTargetType;
  targetLabel: string;
  reason: string;
  details: string;
  submittedAt: string;
  status: ReportStatus;
  history: ReportHistoryEntry[];
};

export type AdminActivity = {
  id: string;
  title: string;
  detail: string;
  date: string;
  tone: "emerald" | "sky" | "amber" | "rose";
};
