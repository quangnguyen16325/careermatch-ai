import { io, type Socket } from "socket.io-client";
import { getApiBaseUrl } from "../config/env";
import { apiClient } from "./apiClient";

export function getSocketBaseUrl(): string {
  return getApiBaseUrl().replace(/\/api\/v1\/?$/, "");
}

export function connectNotificationSocket(handlers: {
  onNotification?: (payload: unknown) => void;
  onUnreadCount?: (count: number) => void;
}): Socket | null {
  const token = apiClient.getAccessToken();
  if (!token) return null;

  const socket = io(getSocketBaseUrl(), {
    transports: ["websocket", "polling"],
    auth: { token: `Bearer ${token}` },
    reconnection: true,
    reconnectionAttempts: 5,
  });

  if (handlers.onNotification) {
    socket.on("notification:new", handlers.onNotification);
  }
  if (handlers.onUnreadCount) {
    socket.on("notification:unread-count", (data: { unreadCount?: number }) => {
      if (typeof data?.unreadCount === "number") {
        handlers.onUnreadCount?.(data.unreadCount);
      }
    });
  }

  return socket;
}
