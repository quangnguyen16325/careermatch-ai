import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { getWorkspaceAccess } from "../../auth/workspaceSession";
import {
  getStudentNotifications,
  getStudentUnreadCount,
  markAllStudentNotificationsRead,
  markStudentNotificationRead,
  NOTIFICATION_PAGE_SIZE,
} from "./notificationsApi";
import type { StudentNotification } from "./notificationsApi";
import { bindNotificationEvents } from "./notificationRealtime";
import type { NotificationReadEvent } from "./notificationRealtime";
import {
  mergeNotifications,
  rememberNotificationEvent,
  upsertNotification,
} from "./notificationState";

type RealtimeStatus = "connecting" | "connected" | "disconnected";

export interface StudentNotificationsController {
  items: StudentNotification[];
  total: number;
  page: number;
  totalPages: number;
  unreadCount: number;
  unreadOnly: boolean;
  loading: boolean;
  error: string;
  actionError: string;
  actionMessage: string;
  pendingIds: ReadonlySet<string>;
  markAllPending: boolean;
  realtimeStatus: RealtimeStatus;
  realtimeMessage: string;
  refresh: () => Promise<void>;
  goToPage: (page: number) => void;
  setUnreadOnly: (unreadOnly: boolean) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

function messageFromError(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

export function useStudentNotifications(): StudentNotificationsController {
  const [items, setItems] = useState<StudentNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnlyState] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [markAllPending, setMarkAllPending] = useState(false);
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>("connecting");
  const [realtimeMessage, setRealtimeMessage] = useState("");

  const itemsRef = useRef(items);
  const unreadCountRef = useRef(unreadCount);
  const queryRef = useRef({ page: 1, unreadOnly: false });
  const countVersionRef = useRef(0);
  const requestIdRef = useRef(0);
  const activeRequestRef = useRef<AbortController | null>(null);
  const pendingIdsRef = useRef(pendingIds);
  const markAllPendingRef = useRef(false);
  const seenIdsRef = useRef(new Set<string>());
  const pendingRealtimeRef = useRef(new Map<string, StudentNotification>());

  const commitItems = useCallback((next: StudentNotification[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const commitUnreadCount = useCallback((next: number) => {
    const safeCount = Math.max(0, Math.trunc(next));
    unreadCountRef.current = safeCount;
    setUnreadCount(safeCount);
  }, []);

  const updatePendingIds = useCallback((id: string, pending: boolean) => {
    const next = new Set(pendingIdsRef.current);
    if (pending) next.add(id);
    else next.delete(id);
    pendingIdsRef.current = next;
    setPendingIds(next);
  }, []);

  const refresh = useCallback(async () => {
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;
    const requestId = ++requestIdRef.current;
    const requestedQuery = { ...queryRef.current };
    const countVersion = countVersionRef.current;

    setLoading(true);
    setError("");

    try {
      const response = await getStudentNotifications(
        requestedQuery.page,
        requestedQuery.unreadOnly,
        controller.signal,
      );
      if (controller.signal.aborted || requestId !== requestIdRef.current)
        return;

      const serverIds = new Set(response.items.map((item) => item.id));
      const serverItems = response.items.map((item) => {
        seenIdsRef.current.add(item.id);
        const existing = itemsRef.current.find(
          (current) => current.id === item.id,
        );
        return existing?.readAt && !item.readAt
          ? { ...item, readAt: existing.readAt }
          : item;
      });

      const pendingRealtime = Array.from(
        pendingRealtimeRef.current.values(),
      ).filter(
        (notification) =>
          requestedQuery.page === 1 &&
          (!requestedQuery.unreadOnly || notification.readAt === null) &&
          !serverIds.has(notification.id),
      );
      let merged = mergeNotifications(
        serverItems,
        pendingRealtime,
        NOTIFICATION_PAGE_SIZE,
      );

      for (const [id, notification] of pendingRealtimeRef.current) {
        if (serverIds.has(id)) pendingRealtimeRef.current.delete(id);
        else if (notification.readAt && requestedQuery.unreadOnly) {
          pendingRealtimeRef.current.delete(id);
        }
      }

      const updatedTotal = response.total + pendingRealtime.length;
      const pages = Math.max(
        1,
        Math.ceil(updatedTotal / NOTIFICATION_PAGE_SIZE),
        response.totalPages,
      );
      if (requestedQuery.page > pages) {
        queryRef.current = { ...requestedQuery, page: pages };
        setPage(pages);
        return;
      }

      merged = merged.slice(0, NOTIFICATION_PAGE_SIZE);
      commitItems(merged);
      setTotal(updatedTotal);
      setTotalPages(pages);
      if (countVersion === countVersionRef.current) {
        countVersionRef.current += 1;
        commitUnreadCount(response.unreadCount);
      }
    } catch (cause: unknown) {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setError(messageFromError(cause, "Notifications could not be loaded."));
      }
    } finally {
      if (requestId === requestIdRef.current) {
        activeRequestRef.current = null;
        setLoading(false);
      }
    }
  }, [commitItems, commitUnreadCount]);

  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const refreshUnreadCount = useCallback(async () => {
    const countVersion = countVersionRef.current;
    const count = await getStudentUnreadCount();
    if (countVersion === countVersionRef.current) {
      countVersionRef.current += 1;
      commitUnreadCount(count);
    }
  }, [commitUnreadCount]);

  const handleNotification = useCallback(
    (notification: StudentNotification) => {
      if (!rememberNotificationEvent(seenIdsRef.current, notification.id))
        return;
      pendingRealtimeRef.current.set(notification.id, notification);
      countVersionRef.current += 1;

      if (notification.readAt === null) {
        commitUnreadCount(unreadCountRef.current + 1);
      }

      const currentQuery = queryRef.current;
      if (!currentQuery.unreadOnly || notification.readAt === null) {
        commitItems(
          upsertNotification(
            itemsRef.current,
            notification,
            NOTIFICATION_PAGE_SIZE,
          ),
        );
        setTotal((value) => value + 1);
      }

      if (currentQuery.page !== 1) {
        queryRef.current = { ...currentQuery, page: 1 };
        setPage(1);
      }
    },
    [commitItems, commitUnreadCount],
  );

  const handleRead = useCallback(
    (event: NotificationReadEvent) => {
      const readAt = new Date().toISOString();
      const pending = pendingRealtimeRef.current.get(event.id);
      if (pending) {
        pendingRealtimeRef.current.set(event.id, { ...pending, readAt });
      }

      const current = itemsRef.current.find(
        (notification) => notification.id === event.id,
      );
      if (current && !current.readAt) {
        const updated = itemsRef.current.map((notification) =>
          notification.id === event.id
            ? { ...notification, readAt }
            : notification,
        );
        if (queryRef.current.unreadOnly) {
          commitItems(updated.filter((item) => item.id !== event.id));
          setTotal((value) => Math.max(0, value - 1));
        } else {
          commitItems(updated);
        }
      }

      if (event.unreadCount !== undefined) {
        countVersionRef.current += 1;
        commitUnreadCount(event.unreadCount);
      } else {
        void refreshUnreadCount().catch((cause: unknown) => {
          setRealtimeMessage(
            messageFromError(cause, "Unread count could not be refreshed."),
          );
        });
      }
    },
    [commitItems, commitUnreadCount, refreshUnreadCount],
  );

  const handleDeleted = useCallback(
    (id: string) => {
      const deleted = itemsRef.current.find((item) => item.id === id);
      if (deleted) {
        commitItems(itemsRef.current.filter((item) => item.id !== id));
        setTotal((value) => Math.max(0, value - 1));
        if (!deleted.readAt) {
          countVersionRef.current += 1;
          commitUnreadCount(unreadCountRef.current - 1);
        }
      }
      pendingRealtimeRef.current.delete(id);
    },
    [commitItems, commitUnreadCount],
  );

  useEffect(() => {
    void refresh();
  }, [page, refresh, unreadOnly]);

  useEffect(() => {
    let disposed = false;
    const socket = io(window.location.origin, {
      path: "/socket.io/",
      autoConnect: false,
      transports: ["websocket"],
      auth: (callback) => {
        void getWorkspaceAccess()
          .then((session) => {
            if (
              disposed ||
              session.status !== "authenticated" ||
              session.role !== "STUDENT"
            ) {
              callback({});
              return;
            }
            callback({ token: session.accessToken });
          })
          .catch(() => callback({}));
      },
    });

    const unsubscribe = bindNotificationEvents(socket, {
      onConnect: () => {
        setRealtimeStatus("connected");
        setRealtimeMessage("");
        void refreshRef.current();
      },
      onDisconnect: () => setRealtimeStatus("disconnected"),
      onConnectError: () => {
        setRealtimeStatus("disconnected");
        setRealtimeMessage(
          "Live updates are unavailable. You can still refresh the inbox.",
        );
      },
      onNotification: handleNotification,
      onRead: handleRead,
      onDeleted: handleDeleted,
      onUnreadCount: (count) => {
        countVersionRef.current += 1;
        commitUnreadCount(count);
      },
      onInvalidPayload: () => {
        setRealtimeMessage(
          "A live update could not be read. Refresh the inbox to sync.",
        );
        void refreshRef.current();
      },
    });

    socket.connect();
    return () => {
      disposed = true;
      activeRequestRef.current?.abort();
      unsubscribe();
      socket.disconnect();
    };
  }, [
    commitUnreadCount,
    handleDeleted,
    handleNotification,
    handleRead,
  ]);

  const goToPage = useCallback((nextPage: number) => {
    const safePage = Math.max(1, Math.trunc(nextPage));
    queryRef.current = { ...queryRef.current, page: safePage };
    setPage(safePage);
  }, []);

  const setUnreadOnly = useCallback((nextUnreadOnly: boolean) => {
    queryRef.current = { page: 1, unreadOnly: nextUnreadOnly };
    setPage(1);
    setUnreadOnlyState(nextUnreadOnly);
  }, []);

  const markAsRead = useCallback(
    async (id: string) => {
      if (pendingIdsRef.current.has(id)) return;
      const existing = itemsRef.current.find((item) => item.id === id);
      if (!existing || existing.readAt) return;

      updatePendingIds(id, true);
      setActionError("");
      setActionMessage("");
      const countVersion = countVersionRef.current;

      try {
        const updated = await markStudentNotificationRead(id);
        const readAt = updated.readAt ?? new Date().toISOString();
        const next = itemsRef.current.map((item) =>
          item.id === id ? { ...item, ...updated, readAt } : item,
        );
        pendingRealtimeRef.current.set(id, { ...updated, readAt });

        if (queryRef.current.unreadOnly) {
          commitItems(next.filter((item) => item.id !== id));
          setTotal((value) => Math.max(0, value - 1));
        } else {
          commitItems(next);
        }

        if (countVersion === countVersionRef.current) {
          countVersionRef.current += 1;
          commitUnreadCount(unreadCountRef.current - 1);
        }
        setActionMessage("Notification marked as read.");

        try {
          await refreshUnreadCount();
        } catch (cause: unknown) {
          setActionError(
            `Notification was marked as read, but the unread count could not be refreshed: ${messageFromError(cause, "Please refresh the inbox.")}`,
          );
        }
      } catch (cause: unknown) {
        setActionError(
          messageFromError(cause, "The notification could not be marked as read."),
        );
      } finally {
        updatePendingIds(id, false);
      }
    },
    [
      commitItems,
      commitUnreadCount,
      refreshUnreadCount,
      updatePendingIds,
    ],
  );

  const markAllAsRead = useCallback(async () => {
    if (markAllPendingRef.current || unreadCountRef.current === 0) return;
    markAllPendingRef.current = true;
    setMarkAllPending(true);
    setActionError("");
    setActionMessage("");
    const countVersion = countVersionRef.current;

    try {
      const updatedCount = await markAllStudentNotificationsRead();
      const readAt = new Date().toISOString();
      for (const [id, notification] of pendingRealtimeRef.current) {
        if (!notification.readAt) {
          pendingRealtimeRef.current.set(id, { ...notification, readAt });
        }
      }

      if (queryRef.current.unreadOnly) {
        commitItems([]);
        setTotal(0);
      } else {
        commitItems(
          itemsRef.current.map((item) =>
            item.readAt ? item : { ...item, readAt },
          ),
        );
      }

      if (countVersion === countVersionRef.current) {
        countVersionRef.current += 1;
        commitUnreadCount(
          Math.max(0, unreadCountRef.current - updatedCount),
        );
      }
      setActionMessage("All notifications marked as read.");

      try {
        await refreshUnreadCount();
      } catch (cause: unknown) {
        setActionError(
          `Notifications were marked as read, but the unread count could not be refreshed: ${messageFromError(cause, "Please refresh the inbox.")}`,
        );
      }
    } catch (cause: unknown) {
      setActionError(
        messageFromError(cause, "Notifications could not be marked as read."),
      );
    } finally {
      markAllPendingRef.current = false;
      setMarkAllPending(false);
    }
  }, [
    commitItems,
    commitUnreadCount,
    markAllPending,
    refreshUnreadCount,
  ]);

  return {
    items,
    total,
    page,
    totalPages,
    unreadCount,
    unreadOnly,
    loading,
    error,
    actionError,
    actionMessage,
    pendingIds,
    markAllPending,
    realtimeStatus,
    realtimeMessage,
    refresh,
    goToPage,
    setUnreadOnly,
    markAsRead,
    markAllAsRead,
  };
}
