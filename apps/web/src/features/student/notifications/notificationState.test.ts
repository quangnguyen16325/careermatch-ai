import { describe, expect, it } from "vitest";
import {
  mergeNotifications,
  rememberNotificationEvent,
  upsertNotification,
} from "./notificationState";
import type { StudentNotification } from "./notificationsApi";

function makeNotification(
  id: string,
  createdAt: string,
  readAt: string | null = null,
): StudentNotification {
  return {
    id,
    userId: "22222222-2222-4222-8222-222222222222",
    type: "JOB_RECOMMENDATION",
    title: `Notification ${id}`,
    body: "A recommendation is available.",
    data: null,
    readAt,
    createdAt,
  };
}

describe("notificationState", () => {
  it("counts a repeated event ID only once", () => {
    const seenIds = new Set<string>();
    const id = "11111111-1111-4111-8111-111111111111";

    expect(rememberNotificationEvent(seenIds, id)).toBe(true);
    expect(rememberNotificationEvent(seenIds, id)).toBe(false);
    expect(seenIds.size).toBe(1);
  });

  it("deduplicates repeated event delivery by stable ID and preserves read state", () => {
    const readAt = "2026-11-26T10:05:00.000Z";
    const existing = makeNotification(
      "11111111-1111-4111-8111-111111111111",
      "2026-11-26T10:00:00.000Z",
      readAt,
    );

    const result = upsertNotification(
      [existing],
      { ...existing, readAt: null },
      20,
    );

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(existing.id);
    expect(result[0].readAt).toBe(readAt);
  });

  it("merges notifications newest-first and respects the visible page limit", () => {
    const older = makeNotification(
      "11111111-1111-4111-8111-111111111111",
      "2026-11-25T10:00:00.000Z",
    );
    const newer = makeNotification(
      "22222222-2222-4222-8222-222222222222",
      "2026-11-26T10:00:00.000Z",
    );

    expect(mergeNotifications([older], [newer, older], 1)).toEqual([newer]);
  });
});
