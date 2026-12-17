import { useId, useRef } from "react";
import {
  ArrowRight,
  ArrowsClockwise,
  Bell,
  Briefcase,
  Buildings,
  CalendarDots,
  Check,
  FileText,
  Sparkle,
} from "@phosphor-icons/react";
import { useI18n } from "../../../shared/i18n";
import type { StudentNotification } from "./notificationsApi";
import type { StudentNotificationsController } from "./useStudentNotifications";

function iconForType(type: string) {
  switch (type) {
    case "CV_ANALYSIS_COMPLETED":
      return FileText;
    case "JOB_RECOMMENDATION":
      return Sparkle;
    case "INTERVIEW_INVITATION":
    case "INTERVIEW_CONFIRMED":
    case "INTERVIEW_DECLINED":
      return CalendarDots;
    case "COMPANY_VERIFIED":
    case "COMPANY_VERIFICATION_REQUIRED":
      return Buildings;
    default:
      return Briefcase;
  }
}

function destinationForNotification(notification: StudentNotification): string | null {
  switch (notification.type) {
    case "CV_ANALYSIS_COMPLETED": {
      const data = notification.data as Record<string, unknown> | null;
      const cvId = typeof data?.cvId === "string" ? data.cvId : null;
      const analysisId = typeof data?.analysisId === "string" ? data.analysisId : null;
      if (cvId && analysisId) {
        return `/student?section=cvs&cvId=${encodeURIComponent(cvId)}&analysisId=${encodeURIComponent(analysisId)}`;
      }
      return "/student?section=cvs";
    }
    case "JOB_RECOMMENDATION":
      return "/student?section=recommendations";
    case "APPLICATION_SHORTLISTED":
    case "APPLICATION_ACCEPTED":
    case "APPLICATION_REJECTED":
    case "APPLICATION_WITHDRAWN":
    case "INTERVIEW_INVITATION":
    case "INTERVIEW_CONFIRMED":
    case "INTERVIEW_DECLINED":
      return "/student?section=applications";
    default:
      return null;
  }
}

function formatShortTime(value: string, locale: "en" | "vi"): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return locale === "vi" ? "Vừa xong" : "Just now";
  if (mins < 60) return locale === "vi" ? `${mins} phút trước` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return locale === "vi" ? `${hours} giờ trước` : `${hours}h ago`;
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

type HeaderNotificationBellProps = {
  notifications: StudentNotificationsController;
  isNotificationsPage: boolean;
  onNavigate: (href: string) => void;
};

export function HeaderNotificationBell({
  notifications,
  isNotificationsPage,
  onNavigate,
}: HeaderNotificationBellProps) {
  const { locale, tx } = useI18n();
  const popoverId = `student-notif-popover-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const popoverRef = useRef<HTMLDivElement>(null);
  const {
    items,
    unreadCount,
    loading,
    pendingIds,
    markAllPending,
    realtimeStatus,
    refresh,
    markAsRead,
    markAllAsRead,
  } = notifications;

  const previewItems = items.slice(0, 6);

  function closePopover() {
    const el = popoverRef.current;
    if (el && typeof el.hidePopover === "function") {
      try {
        el.hidePopover();
      } catch {
        // Already closed
      }
    }
  }

  function handleNavigate(href: string) {
    closePopover();
    onNavigate(href);
  }

  const buttonLabel =
    unreadCount > 0
      ? tx(
          `Notifications, ${unreadCount} unread`,
          `Thông báo, ${unreadCount} chưa đọc`,
        )
      : tx("Notifications", "Thông báo");

  return (
    <>
      <button
        type="button"
        className="cm-student-icon-btn"
        aria-label={buttonLabel}
        aria-controls={popoverId}
        aria-current={isNotificationsPage ? "page" : undefined}
        {...({ popovertarget: popoverId, popovertargetaction: "toggle" } as Record<string, string>)}
      >
        <Bell size={19} weight="duotone" aria-hidden="true" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="cm-student-bell-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        className="cm-notif-popover"
        {...({ popover: "auto" } as Record<string, string>)}
      >
        <div className="cm-notif-popover__header">
          <h2 className="cm-notif-popover__title">
            <span
              className={`cm-notif-live-dot${realtimeStatus === "connected" ? " cm-notif-live-dot--connected" : ""}`}
              title={
                realtimeStatus === "connected"
                  ? tx("Live updates connected", "Đã kết nối cập nhật trực tiếp")
                  : tx("Reconnecting…", "Đang kết nối lại…")
              }
              aria-hidden="true"
            />
            {tx("Notifications", "Thông báo")}
            {unreadCount > 0 && (
              <span className="cm-badge cm-badge--ai text-xs">
                {tx(`${unreadCount} new`, `${unreadCount} mới`)}
              </span>
            )}
          </h2>
          <div className="cm-notif-popover__actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="cm-notif-popover__text-btn"
                disabled={markAllPending}
                onClick={() => void markAllAsRead()}
              >
                <Check size={14} weight="bold" aria-hidden="true" />
                {markAllPending
                  ? tx("Marking…", "Đang xử lý…")
                  : tx("Mark all", "Đọc tất cả")}
              </button>
            )}
            <button
              type="button"
              className="cm-notif-popover__text-btn"
              disabled={loading}
              aria-label={tx("Refresh notifications", "Làm mới thông báo")}
              onClick={() => void refresh()}
            >
              <ArrowsClockwise size={15} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>

        {previewItems.length === 0 ? (
          <div className="cm-notif-popover__empty">
            {loading
              ? tx("Loading notifications…", "Đang tải thông báo…")
              : tx(
                  "You’re all caught up. No notifications yet.",
                  "Bạn đã xem hết thông báo. Chưa có thông báo mới.",
                )}
          </div>
        ) : (
          <ul className="cm-notif-popover__list">
            {previewItems.map((item) => {
              const unread = item.readAt === null;
              const Icon = iconForType(item.type);
              const href = destinationForNotification(item);
              const pending = pendingIds.has(item.id);
              return (
                <li
                  key={item.id}
                  className={`cm-notif-popover__item${unread ? " cm-notif-popover__item--unread" : ""}`}
                >
                  <span className="cm-notif-popover__item-icon" aria-hidden="true">
                    <Icon size={17} weight="duotone" />
                  </span>
                  <div className="cm-notif-popover__item-body">
                    <p className="cm-notif-popover__item-title">{item.title}</p>
                    <p className="cm-notif-popover__item-desc">{item.body}</p>
                    <div className="cm-notif-popover__item-meta">
                      <time dateTime={item.createdAt}>
                        {formatShortTime(item.createdAt, locale)}
                      </time>
                      {href && (
                        <a
                          href={href}
                          className="cm-notif-popover__item-link"
                          onClick={(event) => {
                            if (
                              !event.metaKey &&
                              !event.ctrlKey &&
                              !event.shiftKey &&
                              !event.altKey &&
                              event.button === 0
                            ) {
                              event.preventDefault();
                              if (unread) void markAsRead(item.id);
                              handleNavigate(href);
                            }
                          }}
                        >
                          {tx("Open", "Mở")}
                        </a>
                      )}
                      {unread && (
                        <button
                          type="button"
                          className="cm-notif-popover__text-btn"
                          style={{ padding: "0 0.25rem", minBlockSize: "1.5rem" }}
                          disabled={pending}
                          onClick={() => void markAsRead(item.id)}
                        >
                          {pending ? "…" : tx("Mark read", "Đã đọc")}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="cm-notif-popover__footer">
          <a
            href="/student?section=notifications"
            className="cm-notif-popover__footer-link"
            onClick={(event) => {
              if (
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey &&
                event.button === 0
              ) {
                event.preventDefault();
                handleNavigate("/student?section=notifications");
              }
            }}
          >
            {tx("View all notifications", "Xem tất cả thông báo")}{" "}
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </a>
        </div>
      </div>
    </>
  );
}
