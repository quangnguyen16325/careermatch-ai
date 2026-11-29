import { useUiCopy } from "../../../shared/i18n/uiCopy";
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  FileCheck2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import type { StudentNotification } from "./notificationsApi";
import type { StudentNotificationsController } from "./useStudentNotifications";

const typeDetails: Record<
  string,
  { label: string; Icon: typeof Bell; destination: string | null }
> = {
  CV_ANALYSIS_COMPLETED: {
    label: "CV analysis",
    Icon: FileCheck2,
    destination: "/student?section=cvs",
  },
  JOB_RECOMMENDATION: {
    label: "AI job match",
    Icon: Sparkles,
    destination: "/student?section=recommendations",
  },
  NEW_APPLICATION: {
    label: "Application",
    Icon: BriefcaseBusiness,
    destination: "/student?section=applications",
  },
  APPLICATION_WITHDRAWN: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: "/student?section=applications",
  },
  APPLICATION_SHORTLISTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: "/student?section=applications",
  },
  INTERVIEW_INVITATION: {
    label: "Interview invitation",
    Icon: CalendarDays,
    destination: "/student?section=applications",
  },
  INTERVIEW_CONFIRMED: {
    label: "Interview update",
    Icon: CalendarDays,
    destination: "/student?section=applications",
  },
  INTERVIEW_DECLINED: {
    label: "Interview update",
    Icon: CalendarDays,
    destination: "/student?section=applications",
  },
  APPLICATION_ACCEPTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: "/student?section=applications",
  },
  APPLICATION_REJECTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: "/student?section=applications",
  },
  COMPANY_VERIFICATION_REQUIRED: {
    label: "Company update",
    Icon: Building2,
    destination: null,
  },
  COMPANY_VERIFIED: {
    label: "Company update",
    Icon: Building2,
    destination: null,
  },
  JOB_APPROVAL_REQUIRED: {
    label: "Job update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  JOB_APPROVED: {
    label: "Job update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  JOB_REJECTED: {
    label: "Job update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  NEW_REPORT: {
    label: "Account update",
    Icon: Bell,
    destination: null,
  },
};

function getTypeDetails(notification: StudentNotification) {
  const base = typeDetails[notification.type] ?? {
    label: "Notification",
    Icon: Bell,
    destination: null,
  };
  if (notification.type === "CV_ANALYSIS_COMPLETED") {
    const data = notification.data as Record<string, unknown> | null;
    const cvId = typeof data?.cvId === "string" ? data.cvId : null;
    const analysisId = typeof data?.analysisId === "string" ? data.analysisId : null;
    if (cvId && analysisId) {
      return {
        ...base,
        destination: `/student?section=cvs&cvId=${encodeURIComponent(cvId)}&analysisId=${encodeURIComponent(analysisId)}`,
      };
    }
  }
  return base;
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function NotificationCard({
  notification,
  pending,
  onMarkAsRead,
  onNavigate,
}: {
  notification: StudentNotification;
  pending: boolean;
  onMarkAsRead: (id: string) => void;
  onNavigate?: (href: string) => void;
}) {
  const ui = useUiCopy();
  const unread = notification.readAt === null;
  const details = getTypeDetails(notification);
  const Icon = details.Icon;

  return (
    <Card
      as="article"
      aria-label={ui("Notification: {0}, {1}", notification.title, unread ? "unread" : "read")}
      className={`min-w-0 border ${unread ? "border-[#b7dccb] bg-[#f1f8f4]" : "border-slate-200 bg-white"}`}
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl ${unread ? "bg-[#dff2e8] text-[#06573f]" : "bg-slate-100 text-slate-600"}`}
        >
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#d6e4de] bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-[#315d4d]">
              {details.label}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${unread ? "bg-[#007c5a] text-white" : "bg-slate-100 text-slate-600"}`}
            >
              {unread ? ui("Unread") : ui("Read")}
            </span>
          </div>
          <h2 className="mt-2.5 break-words text-base font-semibold leading-6 text-[#17212c]">
            {notification.title}
          </h2>
          <p className="mt-1 break-words text-sm leading-6 text-[#52606d]">
            {notification.body}
          </p>
          <time
            className="mt-2.5 block text-xs font-medium text-slate-500"
            dateTime={notification.createdAt}
          >
            {formatCreatedAt(notification.createdAt)}
          </time>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {details.destination && (
              <a
                className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-[#007c5a] underline decoration-[#007c5a]/40 underline-offset-4 hover:bg-white/80"
                href={details.destination}
                onClick={(event) => {
                  if (
                    onNavigate &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey &&
                    event.button === 0
                  ) {
                    event.preventDefault();
                    if (unread) onMarkAsRead(notification.id);
                    onNavigate(details.destination!);
                  }
                }}
              >
                {ui("Open")}{" "}
                {details.destination.includes("applications")
                  ? ui("applications")
                  : details.destination.includes("cvs")
                    ? ui("CV analysis")
                    : ui("AI matches")}
              </a>
            )}
            {unread && (
              <Button
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => onMarkAsRead(notification.id)}
              >
                <Check aria-hidden="true" size={15} />
                {pending ? ui("Marking as read…") : ui("Mark as read")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function NotificationInboxPage({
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
  onNavigate,
}: StudentNotificationsController & { onNavigate?: (href: string) => void }) {
  const ui = useUiCopy();
  const connectionText =
    realtimeStatus === "connected"
      ? "Live updates connected"
      : realtimeStatus === "connecting"
        ? "Connecting to live updates…"
        : "Live updates unavailable";

  return (
    <section aria-labelledby="student-notifications-title" className="space-y-6">
      <header className="flex flex-col gap-5 rounded-2xl border border-[#d9e3ec] bg-white p-5 shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#007c5a]">
            {ui("Career workspace / Notifications")}
          </p>
          <h1
            id="student-notifications-title"
            className="mt-1.5 text-3xl font-bold tracking-tight text-[#17212c]"
          >
            {ui("Notifications")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c6672]">
            {ui("Application, interview, AI CV analysis, and job updates in one place.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw aria-hidden="true" size={16} />
            {ui("Refresh")}
          </Button>
          <Button
            disabled={unreadCount === 0 || markAllPending}
            onClick={() => void markAllAsRead()}
          >
            <Check aria-hidden="true" size={16} />
            {markAllPending ? ui("Marking all as read…") : ui("Mark all as read")}
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p aria-live="polite" className="text-sm font-semibold text-[#17212c]">
          {unreadCount === 0
            ? ui("You’re all caught up.")
            : ui("{0} unread {1}", unreadCount, unreadCount === 1 ? "notification" : "notifications")}
          {total > 0 && ` · ${total} ${total === 1 ? "item" : "items"}`}
        </p>
        <p
          role="status"
          aria-live="polite"
          className={`text-sm font-medium ${realtimeStatus === "connected" ? "text-[#007c5a]" : "text-slate-500"}`}
        >
          {connectionText}
        </p>
      </div>
      {realtimeMessage && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {ui(realtimeMessage)}
        </p>
      )}

      <div
        aria-label={ui("Notification filters")}
        className="flex flex-wrap gap-2"
        role="group"
      >
        <Button
          variant={unreadOnly ? "secondary" : "primary"}
          size="sm"
          aria-pressed={!unreadOnly}
          onClick={() => setUnreadOnly(false)}
        >
          {ui("All notifications")}
        </Button>
        <Button
          variant={unreadOnly ? "primary" : "secondary"}
          size="sm"
          aria-pressed={unreadOnly}
          onClick={() => setUnreadOnly(true)}
        >
          {ui("Unread")}
        </Button>
      </div>

      {error && (
        <Card>
          <p role="alert" className="font-medium text-rose-800">
            {ui(error)}
          </p>
          <Button
            className="mt-4"
            variant="secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            {ui("Try again")}
          </Button>
        </Card>
      )}
      {actionError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {ui(actionError)}
        </p>
      )}
      {actionMessage && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {ui(actionMessage)}
        </p>
      )}

      {loading && items.length === 0 && (
        <div aria-label={ui("Loading notifications")} role="status" className="space-y-3">
          {[1, 2, 3].map((skeleton) => (
            <div
              key={skeleton}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
          <span className="sr-only">{ui("Loading notifications…")}</span>
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <Card className="border-dashed border-slate-300 bg-white p-8 text-center sm:p-12">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#eef7f3] text-[#06573f]">
            <Bell aria-hidden="true" size={24} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-[#17212c]">
            {unreadOnly ? ui("No unread notifications") : ui("No notifications yet")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5c6672]">
            {unreadOnly
              ? ui("You’ve read all your updates. New notifications will appear here.")
              : ui("Updates about your applications, interviews, and AI CV analyses will appear here.")}
          </p>
        </Card>
      )}

      {items.length > 0 && (
        <div aria-label={ui("Notifications")} className="space-y-3">
          {items.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              pending={pendingIds.has(notification.id)}
              onMarkAsRead={(id) => void markAsRead(id)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label={ui("Notification pages")}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"
        >
          <Button
            variant="secondary"
            disabled={loading || page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            {ui("Previous")}
          </Button>
          <span className="text-sm font-medium text-slate-600">
            {ui("Page")} {page} {ui("of")} {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={loading || page >= totalPages}
            onClick={() => goToPage(page + 1)}
          >
            {ui("Next")}
          </Button>
        </nav>
      )}
    </section>
  );
}
