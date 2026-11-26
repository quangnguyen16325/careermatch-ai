import { describe, expect, it, vi } from "vitest";
import { bindNotificationEvents } from "./notificationRealtime";

type Listener = (payload?: unknown) => void;

class FakeSocket {
  private readonly listeners = new Map<string, Set<Listener>>();

  on(event: string, listener: Listener) {
    const listeners = this.listeners.get(event) ?? new Set<Listener>();
    listeners.add(listener);
    this.listeners.set(event, listeners);
    return this;
  }

  off(event: string, listener: Listener) {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  emit(event: string, payload?: unknown) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(payload);
    }
  }

  listenerCount() {
    return Array.from(this.listeners.values()).reduce(
      (total, listeners) => total + listeners.size,
      0,
    );
  }
}

const validNotification = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "22222222-2222-4222-8222-222222222222",
  type: "INTERVIEW_INVITATION",
  title: "Interview invitation",
  body: "A company invited you to interview.",
  data: null,
  readAt: null,
  createdAt: "2026-11-26T10:00:00.000Z",
};

describe("notificationRealtime", () => {
  it("accepts only valid notification events and authoritative nonnegative counts", () => {
    const socket = new FakeSocket();
    const onNotification = vi.fn();
    const onCount = vi.fn();
    const onInvalidPayload = vi.fn();
    const cleanup = bindNotificationEvents(
      socket as never,
      {
        onConnect: vi.fn(),
        onDisconnect: vi.fn(),
        onConnectError: vi.fn(),
        onNotification,
        onRead: vi.fn(),
        onDeleted: vi.fn(),
        onUnreadCount: onCount,
        onInvalidPayload,
      },
    );

    socket.emit("notification:new", validNotification);
    socket.emit("notification:new", { id: "missing-fields" });
    socket.emit("notification:unread-count", { unreadCount: -1 });
    socket.emit("notification:unread-count", { unreadCount: 4 });

    expect(onNotification).toHaveBeenCalledTimes(1);
    expect(onCount).toHaveBeenCalledWith(4);
    expect(onInvalidPayload).toHaveBeenCalledTimes(2);
    cleanup();
  });

  it("removes all event handlers when the subscription is cleaned up", () => {
    const socket = new FakeSocket();
    const cleanup = bindNotificationEvents(socket as never, {
      onConnect: vi.fn(),
      onDisconnect: vi.fn(),
      onConnectError: vi.fn(),
      onNotification: vi.fn(),
      onRead: vi.fn(),
      onDeleted: vi.fn(),
      onUnreadCount: vi.fn(),
      onInvalidPayload: vi.fn(),
    });

    expect(socket.listenerCount()).toBe(7);
    cleanup();
    expect(socket.listenerCount()).toBe(0);
  });
});
