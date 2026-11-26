import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../../shared/api/apiClient";
import {
  getStudentNotifications,
  getStudentUnreadCount,
  markAllStudentNotificationsRead,
  markStudentNotificationRead,
  parseStudentNotification,
  parseStudentNotificationPage,
} from "./notificationsApi";

const notification = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "22222222-2222-4222-8222-222222222222",
  type: "INTERVIEW_INVITATION",
  title: "Interview invitation",
  body: "A company invited you to interview.",
  data: { applicationId: "application-1" },
  readAt: null,
  createdAt: "2026-11-26T10:00:00.000Z",
};

const page = {
  items: [notification],
  total: 1,
  page: 1,
  limit: 20,
  totalPages: 1,
  unreadCount: 1,
};

describe("notificationsApi", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("requests the authenticated notification page and validates its response", async () => {
    const secondPage = { ...page, total: 21, page: 2, totalPages: 2 };
    const request = vi
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce(secondPage as never);

    await expect(getStudentNotifications(2, true)).resolves.toEqual(secondPage);
    expect(request).toHaveBeenCalledWith(
      "/notifications?page=2&limit=20&unreadOnly=true",
      { signal: undefined },
    );
  });

  it("requests the authoritative unread count", async () => {
    const request = vi
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce({ unreadCount: 3 } as never);

    await expect(getStudentUnreadCount()).resolves.toBe(3);
    expect(request).toHaveBeenCalledWith("/notifications/unread-count");
  });

  it("normalizes notification timestamps without an offset as UTC", () => {
    const parsed = parseStudentNotification({
      ...notification,
      createdAt: "2026-11-26T04:15:31.768",
    });

    expect(parsed.createdAt).toBe("2026-11-26T04:15:31.768Z");
  });

  it("uses the existing single and bulk mark-read endpoints", async () => {
    const patch = vi
      .spyOn(apiClient, "patch")
      .mockResolvedValueOnce(notification as never)
      .mockResolvedValueOnce({ updatedCount: 2 } as never);

    await expect(
      markStudentNotificationRead(notification.id),
    ).resolves.toEqual(notification);
    await expect(markAllStudentNotificationsRead()).resolves.toBe(2);
    expect(patch).toHaveBeenNthCalledWith(
      1,
      `/notifications/${notification.id}/read`,
      {},
    );
    expect(patch).toHaveBeenNthCalledWith(
      2,
      "/notifications/read-all",
      {},
    );
  });

  it("rejects malformed notification pages and negative unread counts", async () => {
    expect(() =>
      parseStudentNotificationPage({
        ...page,
        items: [{ id: notification.id }],
      }),
    ).toThrow("The notification response is invalid.");

    vi.spyOn(apiClient, "get").mockResolvedValueOnce({
      unreadCount: -1,
    } as never);
    await expect(getStudentUnreadCount()).rejects.toThrow(
      "The unread notification count response is invalid.",
    );
  });
});
