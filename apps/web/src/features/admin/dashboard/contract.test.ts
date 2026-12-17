import { describe, expect, it } from "vitest";
import { isAdminDashboardMetrics } from "./contract";

const metrics = {
  users: {
    total: 3,
    active: 2,
    suspended: 0,
    pending: 1,
    byRole: { STUDENT: 1, EMPLOYER: 1, ADMIN: 1 },
  },
  companies: { total: 1, verified: 0, pending: 1, rejected: 0 },
  jobs: { total: 2, published: 0, pendingApproval: 1, rejected: 1 },
  applications: {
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
  reports: { total: 0, open: 0, reviewing: 0, resolved: 0, dismissed: 0 },
  recentActivities: [],
};

describe("Admin dashboard API contract", () => {
  it("accepts the nested metrics response returned by the service", () => {
    expect(isAdminDashboardMetrics(metrics)).toBe(true);
  });

  it("accepts legitimate zero counts and empty activity", () => {
    expect(isAdminDashboardMetrics(metrics)).toBe(true);
  });

  it("accepts activities whose optional Prisma actor references are null", () => {
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        recentActivities: [
          {
            id: "audit-1",
            actorId: null,
            action: "REPORT_STATUS_UPDATED",
            entity: "Report",
            entityId: null,
            metadata: null,
            createdAt: "2026-11-24T12:00:00.000Z",
            actor: null,
          },
        ],
      }),
    ).toBe(true);
  });

  it("rejects missing, negative, fractional, or malformed metric values", () => {
    expect(isAdminDashboardMetrics({ ...metrics, users: undefined })).toBe(
      false,
    );
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        reports: { ...metrics.reports, open: -1 },
      }),
    ).toBe(false);
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        jobs: { ...metrics.jobs, total: 1.5 },
      }),
    ).toBe(false);
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        recentActivities: [{ id: "audit-1", createdAt: "not-a-date" }],
      }),
    ).toBe(false);
  });

  it("rejects incomplete audit activity while preserving nullable metadata", () => {
    const activity = {
      id: "audit-1",
      actorId: null,
      action: "REPORT_STATUS_UPDATED",
      entity: "Report",
      entityId: null,
      metadata: null,
      createdAt: "2026-11-24T12:00:00.000Z",
      actor: null,
    };
    expect(
      isAdminDashboardMetrics({ ...metrics, recentActivities: [activity] }),
    ).toBe(true);
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        recentActivities: [{ ...activity, metadata: undefined }],
      }),
    ).toBe(false);
    expect(
      isAdminDashboardMetrics({
        ...metrics,
        recentActivities: [
          { ...activity, actor: { id: "x", email: "a@b.test", role: "OWNER" } },
        ],
      }),
    ).toBe(false);
  });
});
