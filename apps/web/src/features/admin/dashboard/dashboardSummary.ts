import type { AdminDashboardActivity } from "./types";

type DashboardActivityRow = {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
};

const knownActionLabels: Record<string, string> = {
  REPORT_STATUS_UPDATED: "Report status updated",
  USER_STATUS_UPDATED: "User status updated",
  REPORT_CREATED: "Report created",
};

function humanizeAction(action: string): string {
  return (
    knownActionLabels[action] ??
    action
      .split("_")
      .filter(Boolean)
      .map((part) => part[0] + part.slice(1).toLowerCase())
      .join(" ")
  );
}

function mapDashboardActivity(
  activity: AdminDashboardActivity,
): DashboardActivityRow {
  const entity = activity.entityId
    ? `${activity.entity} ${activity.entityId}`
    : activity.entity;
  const actor = activity.actor?.email ?? "Actor unavailable";
  return {
    id: activity.id,
    title: humanizeAction(activity.action),
    detail: `${entity} · ${actor}`,
    createdAt: activity.createdAt,
  };
}

function mapDashboardActivities(
  activities: AdminDashboardActivity[],
): DashboardActivityRow[] {
  return activities.map(mapDashboardActivity);
}

export { mapDashboardActivities };
export type { DashboardActivityRow };
