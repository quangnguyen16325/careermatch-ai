import type { StudentNotification } from "./notificationsApi";

export function rememberNotificationEvent(
  seenIds: Set<string>,
  id: string,
): boolean {
  if (seenIds.has(id)) return false;
  seenIds.add(id);
  return true;
}

export function upsertNotification(
  notifications: StudentNotification[],
  incoming: StudentNotification,
  limit: number,
): StudentNotification[] {
  const existing = notifications.find(
    (notification) => notification.id === incoming.id,
  );
  const next = existing
    ? {
        ...existing,
        ...incoming,
        readAt: existing.readAt ?? incoming.readAt,
      }
    : incoming;

  return [
    next,
    ...notifications.filter((notification) => notification.id !== incoming.id),
  ]
    .sort(
      (left, right) =>
        Date.parse(right.createdAt) - Date.parse(left.createdAt),
    )
    .slice(0, limit);
}

export function mergeNotifications(
  current: StudentNotification[],
  incoming: StudentNotification[],
  limit: number,
): StudentNotification[] {
  return incoming.reduce(
    (merged, notification) =>
      upsertNotification(merged, notification, limit),
    current,
  );
}
