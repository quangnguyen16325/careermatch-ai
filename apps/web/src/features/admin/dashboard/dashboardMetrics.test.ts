import { describe, expect, it } from "vitest";
import { getDashboardMetricCards } from "./dashboardMetrics";
import type { AdminDashboardMetrics } from "./types";

const metrics: AdminDashboardMetrics = {
  users: {
    total: 17,
    active: 12,
    suspended: 2,
    pending: 3,
    byRole: { STUDENT: 10, EMPLOYER: 5, ADMIN: 2 },
  },
  companies: { total: 4, verified: 2, pending: 1, rejected: 1 },
  jobs: { total: 8, published: 5, pendingApproval: 2, rejected: 1 },
  applications: {
    total: 31,
    byStatus: {
      SUBMITTED: 11,
      REVIEWING: 7,
      SHORTLISTED: 4,
      INTERVIEW: 3,
      ACCEPTED: 2,
      REJECTED: 4,
    },
  },
  reports: { total: 6, open: 2, reviewing: 1, resolved: 2, dismissed: 1 },
  recentActivities: [],
};

describe("dashboard metric cards", () => {
  it("maps platform totals directly from the API response", () => {
    expect(getDashboardMetricCards(metrics)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "users-total",
          value: 17,
          destination: "Users",
        }),
        expect.objectContaining({
          key: "employers",
          value: 5,
          destination: "Users",
        }),
        expect.objectContaining({
          key: "pending-companies",
          value: 1,
          note: "4 companies total",
          destination: "Company verification",
        }),
        expect.objectContaining({ key: "published-jobs", value: 5 }),
        expect.objectContaining({
          key: "pending-jobs",
          value: 2,
          destination: "Job moderation",
        }),
        expect.objectContaining({ key: "applications", value: 31 }),
        expect.objectContaining({
          key: "open-reports",
          value: 2,
          destination: "Reports",
        }),
      ]),
    );
  });

  it("preserves legitimate zero metrics instead of treating them as unavailable", () => {
    const zeroMetrics = {
      ...metrics,
      users: {
        ...metrics.users,
        total: 0,
        active: 0,
        byRole: { STUDENT: 0, EMPLOYER: 0, ADMIN: 0 },
      },
      companies: { ...metrics.companies, total: 0, pending: 0 },
      jobs: { ...metrics.jobs, published: 0, pendingApproval: 0, total: 0 },
      applications: {
        ...metrics.applications,
        total: 0,
        byStatus: {
          SUBMITTED: 0,
          REVIEWING: 0,
          SHORTLISTED: 0,
          INTERVIEW: 0,
          ACCEPTED: 0,
          REJECTED: 0,
        },
      },
      reports: { ...metrics.reports, open: 0, total: 0 },
    };
    expect(
      getDashboardMetricCards(zeroMetrics).every((card) => card.value === 0),
    ).toBe(true);
  });
});
