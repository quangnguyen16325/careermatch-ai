import { describe, expect, it } from "vitest";
import { mapDashboardActivities } from "./dashboardSummary";
import type { AdminDashboardActivity } from "./types";

const activity: AdminDashboardActivity = {
  id: "audit-1",
  actorId: "admin-id",
  action: "REPORT_STATUS_UPDATED",
  entity: "Report",
  entityId: "report-id",
  metadata: { previousStatus: "OPEN", newStatus: "RESOLVED" },
  createdAt: "2026-11-24T12:00:00.000Z",
  actor: { id: "admin-id", email: "admin@example.test", role: "ADMIN" },
};

describe("dashboard activity presentation", () => {
  it("maps only backend activity fields into readable dashboard rows", () => {
    expect(mapDashboardActivities([activity])).toEqual([
      {
        id: "audit-1",
        title: "Report status updated",
        detail: "Report report-id · admin@example.test",
        createdAt: activity.createdAt,
      },
    ]);
  });

  it("handles nullable audit actor and entity references", () => {
    expect(
      mapDashboardActivities([
        { ...activity, actor: null, actorId: null, entityId: null },
      ])[0]?.detail,
    ).toBe("Report · Actor unavailable");
  });

  it("keeps unknown backend action names visible without inventing an event", () => {
    expect(
      mapDashboardActivities([{ ...activity, action: "UNKNOWN_EVENT_TYPE" }])[0]
        ?.title,
    ).toBe("Unknown Event Type");
  });
});
