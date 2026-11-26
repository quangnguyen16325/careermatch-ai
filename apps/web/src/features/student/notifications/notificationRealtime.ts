import type { Socket } from "socket.io-client";
import { parseStudentNotification } from "./notificationsApi";
import type { StudentNotification } from "./notificationsApi";

export interface NotificationReadEvent {
  id: string;
  unreadCount?: number;
}

export interface NotificationRealtimeHandlers {
  onConnect: () => void;
  onDisconnect: () => void;
  onConnectError: () => void;
  onNotification: (notification: StudentNotification) => void;
  onRead: (event: NotificationReadEvent) => void;
  onDeleted: (id: string) => void;
  onUnreadCount: (count: number) => void;
  onInvalidPayload: () => void;
}

type NotificationSocket = Pick<Socket, "on" | "off">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnreadCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isNotificationId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function bindNotificationEvents(
  socket: NotificationSocket,
  handlers: NotificationRealtimeHandlers,
): () => void {
  const onConnect = () => handlers.onConnect();
  const onDisconnect = () => handlers.onDisconnect();
  const onConnectError = () => handlers.onConnectError();
  const onNotification = (payload: unknown) => {
    try {
      handlers.onNotification(parseStudentNotification(payload));
    } catch {
      handlers.onInvalidPayload();
    }
  };
  const onRead = (payload: unknown) => {
    if (
      !isRecord(payload) ||
      !isNotificationId(payload.id) ||
      (payload.unreadCount !== undefined &&
        !isUnreadCount(payload.unreadCount))
    ) {
      handlers.onInvalidPayload();
      return;
    }

    handlers.onRead({
      id: payload.id,
      ...(payload.unreadCount === undefined
        ? {}
        : { unreadCount: payload.unreadCount }),
    });
  };
  const onDeleted = (payload: unknown) => {
    if (!isRecord(payload) || !isNotificationId(payload.id)) {
      handlers.onInvalidPayload();
      return;
    }
    handlers.onDeleted(payload.id);
  };
  const onUnreadCount = (payload: unknown) => {
    if (!isRecord(payload) || !isUnreadCount(payload.unreadCount)) {
      handlers.onInvalidPayload();
      return;
    }
    handlers.onUnreadCount(payload.unreadCount);
  };

  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  socket.on("connect_error", onConnectError);
  socket.on("notification:new", onNotification);
  socket.on("notification:read", onRead);
  socket.on("notification:deleted", onDeleted);
  socket.on("notification:unread-count", onUnreadCount);

  return () => {
    socket.off("connect", onConnect);
    socket.off("disconnect", onDisconnect);
    socket.off("connect_error", onConnectError);
    socket.off("notification:new", onNotification);
    socket.off("notification:read", onRead);
    socket.off("notification:deleted", onDeleted);
    socket.off("notification:unread-count", onUnreadCount);
  };
}
