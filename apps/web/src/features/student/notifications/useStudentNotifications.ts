import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { getWorkspaceAccess } from "../../auth/workspaceSession";
import {
  getStudentNotifications,
  markAllStudentNotificationsRead,
  markStudentNotificationRead,
} from "./notificationsApi";
import type { StudentNotification } from "./notificationsApi";
import { bindNotificationEvents } from "./notificationRealtime";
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
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const queryRef = useRef({ page: 1, unreadOnly: false });
  const requestIdRef = useRef(0);
  const activeRequestRef = useRef<AbortController | null>(null);
  const pendingIdsRef = useRef(pendingIds);
  const markAllPendingRef = useRef(false);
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

      const pages = response.totalPages;
      if (requestedQuery.page > pages) {
        queryRef.current = { ...requestedQuery, page: pages };
        setPage(pages);
        return;
      }

      itemsRef.current = response.items;
      setItems(response.items);
      setTotal(response.total);
      setTotalPages(pages);
      setUnreadCount(response.unreadCount);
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
  }, []);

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

    socketRef.current = socket;
    let pendingRefresh: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (pendingRefresh !== undefined) return;
      pendingRefresh = setTimeout(() => {
        pendingRefresh = undefined;
        if (!disposed) void refresh();
      }, 25);
    };
    const unsubscribe = bindNotificationEvents(socket, {
      onConnect: () => {
        setRealtimeStatus("connected");
        setRealtimeMessage("");
        scheduleRefresh();
      },
      onDisconnect: () => setRealtimeStatus("disconnected"),
      onConnectError: () => {
        setRealtimeStatus("disconnected");
        setRealtimeMessage(
          "Live updates are unavailable. You can still refresh the inbox.",
        );
      },
      onNotification: scheduleRefresh,
      onRead: scheduleRefresh,
      onDeleted: scheduleRefresh,
      onUnreadCount: scheduleRefresh,
      onInvalidPayload: () => {
        setRealtimeMessage(
          "A live update could not be read. Refresh the inbox to sync.",
        );
        scheduleRefresh();
      },
    });

    socket.connect();
    return () => {
      disposed = true;
      clearTimeout(pendingRefresh);
      socketRef.current = null;
      activeRequestRef.current?.abort();
      unsubscribe();
      socket.disconnect();
    };
  }, [refresh]);

  const refreshInbox = useCallback(async () => {
    if (!socketRef.current?.connected) socketRef.current?.connect();
    await refresh();
  }, [refresh]);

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
  
      try {
        await markStudentNotificationRead(id);
        setActionMessage("Notification marked as read.");
        await refresh();
      } catch (cause: unknown) {
        setActionError(
          messageFromError(cause, "The notification could not be marked as read."),
        );
      } finally {
        updatePendingIds(id, false);
      }
    },
    [refresh, updatePendingIds],
  );

  const markAllAsRead = useCallback(async () => {
    if (markAllPendingRef.current || unreadCount === 0) return;
    markAllPendingRef.current = true;
    setMarkAllPending(true);
    setActionError("");
    setActionMessage("");

    try {
      await markAllStudentNotificationsRead();
      setActionMessage("All notifications marked as read.");
      await refresh();
    } catch (cause: unknown) {
      setActionError(
        messageFromError(cause, "Notifications could not be marked as read."),
      );
    } finally {
      markAllPendingRef.current = false;
      setMarkAllPending(false);
    }
  }, [refresh, unreadCount]);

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
    refresh: refreshInbox,
    goToPage,
    setUnreadOnly,
    markAsRead,
    markAllAsRead,
  };
}
