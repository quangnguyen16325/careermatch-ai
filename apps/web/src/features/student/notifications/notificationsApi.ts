import { apiClient } from "../../../shared/api/apiClient";

export const NOTIFICATION_PAGE_SIZE = 20;

export interface StudentNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: unknown;
  readAt: string | null;
  createdAt: string;
}

export interface StudentNotificationPage {
  items: StudentNotification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const hasTimezone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(value);
  const timestamp = Date.parse(hasTimezone ? value : `${value}Z`);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function parseStudentNotification(
  value: unknown,
): StudentNotification {
  if (!isRecord(value)) {
    throw new Error("The notification response is invalid.");
  }

  const createdAt = normalizeDate(value.createdAt);
  const readAt =
    value.readAt === null ? null : normalizeDate(value.readAt);

  if (
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.userId !== "string" ||
    !value.userId.trim() ||
    typeof value.type !== "string" ||
    !value.type.trim() ||
    typeof value.title !== "string" ||
    typeof value.body !== "string" ||
    (value.readAt !== null && readAt === null) ||
    !createdAt
  ) {
    throw new Error("The notification response is invalid.");
  }

  return {
    id: value.id,
    userId: value.userId,
    type: value.type,
    title: value.title,
    body: value.body,
    data: value.data ?? null,
    readAt,
    createdAt,
  };
}

function parseNonNegativeInteger(value: unknown, message: string): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error(message);
  }
  return value;
}

export function parseStudentNotificationPage(
  value: unknown,
): StudentNotificationPage {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new Error("The notification list response is invalid.");
  }

  const total = parseNonNegativeInteger(
    value.total,
    "The notification list response is invalid.",
  );
  const page = parseNonNegativeInteger(
    value.page,
    "The notification list response is invalid.",
  );
  const limit = parseNonNegativeInteger(
    value.limit,
    "The notification list response is invalid.",
  );
  const totalPages = parseNonNegativeInteger(
    value.totalPages,
    "The notification list response is invalid.",
  );
  const unreadCount = parseNonNegativeInteger(
    value.unreadCount,
    "The notification list response is invalid.",
  );

  if (page < 1 || limit < 1 || totalPages < 1) {
    throw new Error("The notification list response is invalid.");
  }

  return {
    items: value.items.map(parseStudentNotification),
    total,
    page,
    limit,
    totalPages,
    unreadCount,
  };
}

export async function getStudentNotifications(
  page: number,
  unreadOnly: boolean,
  signal?: AbortSignal,
): Promise<StudentNotificationPage> {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(NOTIFICATION_PAGE_SIZE),
  });
  if (unreadOnly) query.set("unreadOnly", "true");

  const response = await apiClient.get<unknown>(
    `/notifications?${query.toString()}`,
    { signal },
  );
  return parseStudentNotificationPage(response);
}

export async function getStudentUnreadCount(): Promise<number> {
  const response = await apiClient.get<unknown>("/notifications/unread-count");
  if (!isRecord(response)) {
    throw new Error("The unread notification count response is invalid.");
  }
  return parseNonNegativeInteger(
    response.unreadCount,
    "The unread notification count response is invalid.",
  );
}

export async function markStudentNotificationRead(
  id: string,
): Promise<StudentNotification> {
  const response = await apiClient.patch<unknown>(
    `/notifications/${encodeURIComponent(id)}/read`,
    {},
  );
  return parseStudentNotification(response);
}

export async function markAllStudentNotificationsRead(): Promise<number> {
  const response = await apiClient.patch<unknown>(
    "/notifications/read-all",
    {},
  );
  if (!isRecord(response)) {
    throw new Error("The mark-all-read response is invalid.");
  }
  return parseNonNegativeInteger(
    response.updatedCount,
    "The mark-all-read response is invalid.",
  );
}
