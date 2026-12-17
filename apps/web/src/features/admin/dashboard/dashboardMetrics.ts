import type { AdminSection } from "../types";
import type { AdminDashboardMetrics } from "./types";

type DashboardMetricCard = {
  key: string;
  label: string;
  value: number;
  note: string;
  destination: AdminSection | null;
  tone: "slate" | "violet" | "sky" | "emerald" | "amber" | "rose";
};

function getDashboardMetricCards(
  metrics: AdminDashboardMetrics,
): DashboardMetricCard[] {
  return [
    {
      key: "users-total",
      label: "Total users",
      value: metrics.users.total,
      note: `${metrics.users.active} active`,
      destination: "Users",
      tone: "slate",
    },
    {
      key: "students",
      label: "Students",
      value: metrics.users.byRole.STUDENT,
      note: "All registered student accounts",
      destination: "Users",
      tone: "sky",
    },
    {
      key: "employers",
      label: "Employers",
      value: metrics.users.byRole.EMPLOYER,
      note: "All registered employer accounts",
      destination: "Users",
      tone: "violet",
    },
    {
      key: "pending-companies",
      label: "Pending verification",
      value: metrics.companies.pending,
      note: `${metrics.companies.total} companies total`,
      destination: "Company verification",
      tone: "amber",
    },
    {
      key: "published-jobs",
      label: "Published jobs",
      value: metrics.jobs.published,
      note: `${metrics.jobs.total} jobs total`,
      destination: "Job moderation",
      tone: "emerald",
    },
    {
      key: "pending-jobs",
      label: "Pending approvals",
      value: metrics.jobs.pendingApproval,
      note: "Jobs awaiting review",
      destination: "Job moderation",
      tone: "amber",
    },
    {
      key: "applications",
      label: "Applications",
      value: metrics.applications.total,
      note: `${metrics.applications.byStatus.SUBMITTED} submitted`,
      destination: null,
      tone: "sky",
    },
    {
      key: "open-reports",
      label: "Open reports",
      value: metrics.reports.open,
      note: `${metrics.reports.total} reports total`,
      destination: "Reports",
      tone: "rose",
    },
  ];
}

export { getDashboardMetricCards };
export type { DashboardMetricCard };
