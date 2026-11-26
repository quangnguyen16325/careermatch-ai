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
    label: "Job recommendation",
    Icon: Sparkles,
    destination: "/student?section=recommendations",
  },
  NEW_APPLICATION: {
    label: "Application",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  APPLICATION_WITHDRAWN: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  APPLICATION_SHORTLISTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  INTERVIEW_INVITATION: {
    label: "Interview invitation",
    Icon: CalendarDays,
    destination: null,
  },
  INTERVIEW_CONFIRMED: {
    label: "Interview update",
    Icon: CalendarDays,
    destination: null,
  },
  INTERVIEW_DECLINED: {
    label: "Interview update",
    Icon: CalendarDays,
    destination: null,
  },
  APPLICATION_ACCEPTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: null,
  },
  APPLICATION_REJECTED: {
    label: "Application update",
    Icon: BriefcaseBusiness,
    destination: null,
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

function getTypeDetails(type: string) {
  return typeDetails[type] ?? {
    label: "Notification",
    Icon: Bell,
    destination: null,
  };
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
}: {
  notification: StudentNotification;
  pending: boolean;
  onMarkAsRead: (id: string) => void;
}) {
  const unread = notification.readAt === null;
  const details = getTypeDetails(notification.type);
  const Icon = details.Icon;

  return (
    <Card
      as="article"
      aria-label={`Notification: ${notification.title}, ${unread ? "unread" : "read"}`}
      className={`min-w-0 border ${unread ? "border-[#2563EB]/35 bg-[#EFF6FF]" : "border-slate-200 bg-white"}`}
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl ${unread ? "bg-[#DBEAFE] text-[#153B65]" : "bg-slate-100 text-slate-600"}`}
        >
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#153B65]">
              {details.label}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${unread ? "bg-[#DBEAFE] text-[#153B65]" : "bg-slate-100 text-slate-600"}`}
            >
              {unread ? "Unread" : "Read"}
            </span>
          </div>
          <h3 className="mt-3 break-words text-base font-semibold leading-6 text-[#153B65]">
            {notification.title}
          </h3>
          <p className="mt-1 break-words text-sm leading-6 text-slate-700">
            {notification.body}
          </p>
          <time
            className="mt-3 block text-xs font-medium text-slate-500"
            dateTime={notification.createdAt}
          >
            {formatCreatedAt(notification.createdAt)}
          </time>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {details.destination && (
              <a
                className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-[#153B65] underline decoration-[#2563EB]/40 underline-offset-4 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                href={details.destination}
              >
                Open {details.destination.includes("applications") ? "applications" : details.destination.includes("cvs") ? "CVs" : "recommendations"}
              </a>
            )}
            {unread && (
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => onMarkAsRead(notification.id)}
              >
                <Check aria-hidden="true" size={16} />
                {pending ? "Marking as read…" : "Mark as read"}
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
}: StudentNotificationsController) {
  const connectionText =
    realtimeStatus === "connected"
      ? "Live updates connected"
      : realtimeStatus === "connecting"
        ? "Connecting to live updates…"
        : "Live updates unavailable";

  return (
    <section aria-labelledby="student-notifications-title" className="space-y-6">
      <header className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-7">
        <div>
          <p className="text-sm font-semibold text-[#16804A]">
            Your career workspace
          </p>
          <h2
            id="student-notifications-title"
            className="mt-2 text-3xl font-bold tracking-tight text-[#153B65]"
          >
            Notifications
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            Application, interview, CV, and job updates in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw aria-hidden="true" size={16} />
            Refresh
          </Button>
          <Button
            disabled={unreadCount === 0 || markAllPending}
            onClick={() => void markAllAsRead()}
          >
            <Check aria-hidden="true" size={16} />
            {markAllPending ? "Marking all as read…" : "Mark all as read"}
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p
          aria-live="polite"
          className="text-sm font-semibold text-[#153B65]"
        >
          {unreadCount === 0
            ? "You’re all caught up."
            : `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`}
          {total > 0 && ` · ${total} ${total === 1 ? "item" : "items"}`}
        </p>
        <p
          role="status"
          aria-live="polite"
          className={`text-sm font-medium ${realtimeStatus === "connected" ? "text-[#16804A]" : "text-slate-500"}`}
        >
          {connectionText}
        </p>
      </div>
      {realtimeMessage && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {realtimeMessage}
        </p>
      )}

      <div
        aria-label="Notification filters"
        className="flex flex-wrap gap-2"
        role="group"
      >
        <Button
          variant={unreadOnly ? "secondary" : "primary"}
          aria-pressed={!unreadOnly}
          onClick={() => setUnreadOnly(false)}
        >
          All notifications
        </Button>
        <Button
          variant={unreadOnly ? "primary" : "secondary"}
          aria-pressed={unreadOnly}
          onClick={() => setUnreadOnly(true)}
        >
          Unread
        </Button>
      </div>

      {error && (
        <Card>
          <p role="alert" className="font-medium text-rose-800">
            {error}
          </p>
          <Button
            className="mt-4"
            variant="secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            Try again
          </Button>
        </Card>
      )}
      {actionError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {actionError}
        </p>
      )}
      {actionMessage && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionMessage}
        </p>
      )}

      {loading && items.length === 0 && (
        <div aria-label="Loading notifications" role="status" className="space-y-3">
          {[1, 2, 3].map((skeleton) => (
            <div
              key={skeleton}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
          <span className="sr-only">Loading notifications…</span>
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <Card className="border-dashed border-slate-300 bg-white p-8 text-center sm:p-12">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#153B65]">
            <Bell aria-hidden="true" size={24} />
          </span>
          <h3 className="mt-4 text-lg font-semibold text-[#153B65]">
            {unreadOnly ? "No unread notifications" : "No notifications yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
            {unreadOnly
              ? "You’ve read all your updates. New notifications will appear here."
              : "Updates about your applications, interviews, and career activity will appear here."}
          </p>
        </Card>
      )}

      {items.length > 0 && (
        <div aria-label="Notifications" className="space-y-3">
          {items.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              pending={pendingIds.has(notification.id)}
              onMarkAsRead={(id) => void markAsRead(id)}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Notification pages"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"
        >
          <Button
            variant="secondary"
            disabled={loading || page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm font-medium text-slate-600">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={loading || page >= totalPages}
            onClick={() => goToPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </section>
  );
}
