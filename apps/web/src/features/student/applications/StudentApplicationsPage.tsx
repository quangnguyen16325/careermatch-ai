import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useState } from "react";
import {
  ArrowUpRight,
  Briefcase,
  Buildings,
  CalendarDots,
  CheckCircle,
  CaretDown,
  Clock,
  Tray,
  MapPin,
  ArrowsClockwise,
  VideoCamera,
  WarningCircle,
  X,
  Record,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { useI18n } from "../../../shared/i18n";
import { useStudentApplications } from "./studentApplicationsContext";
import { StudentJobApplicationAction } from "./StudentJobApplicationAction";
import {
  acceptInterview,
  applicationStatusLabel,
  chronologicalStatusHistory,
  declineInterview,
  type StudentApplication,
  type StudentApplicationStatus,
  type StudentInterview,
  type StudentApplicationStatusHistory,
} from "./studentApplicationApi";
import { ApiError } from "../../../shared/api";
import {
  APPLICATION_LANES,
  groupByApplicationLane,
} from "../../kanban/applicationStatus";
import {
  KanbanBoard,
  KanbanCard,
  KanbanColumn,
  KanbanViewToggle,
  type KanbanViewMode,
} from "../../kanban/components/KanbanBoard";
import { KanbanSavedJobsSection } from "./KanbanSavedJobsSection";
import { filterAndSortStudentApplications } from "./studentApplicationBoard";

type ApplicationFilter = "all" | "pending" | "interviews" | "completed";

const completedStatuses = new Set<StudentApplicationStatus>([
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
]);

const pendingStatuses = new Set<StudentApplicationStatus>([
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
]);

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusTone(
  status: StudentApplicationStatus,
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "ACCEPTED") return "success";
  if (status === "REJECTED" || status === "WITHDRAWN") return "danger";
  if (status === "INTERVIEW") return "info";
  if (status === "SHORTLISTED") return "warning";
  if (status === "REVIEWING") return "info";
  return "neutral";
}

function interviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "INVALID_STATE_TRANSITION")
      return "This invitation has already been responded to or is no longer available.";
    if (error.code === "FORBIDDEN")
      return "You can only respond to your own interview invitations.";
    if (error.code === "INTERVIEW_NOT_FOUND")
      return "This interview invitation could not be found.";
    if (error.code === "NETWORK_ERROR")
      return "The response could not be confirmed because the server is unreachable.";
  }
  return error instanceof Error
    ? error.message
    : "The interview response could not be submitted.";
}

function lastUpdated(application: StudentApplication): string {
  const history = chronologicalStatusHistory(application);
  return history.at(-1)?.createdAt ?? application.submittedAt;
}

function interviewStatusLabel(status: StudentInterview["status"]): string {
  if (status === "PROPOSED") return "Response required";
  if (status === "ACCEPTED") return "Accepted";
  if (status === "DECLINED") return "Declined";
  if (status === "COMPLETED") return "Completed";
  return "Cancelled";
}

function interviewStatusTone(
  status: StudentInterview["status"],
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "ACCEPTED" || status === "COMPLETED") return "success";
  if (status === "DECLINED" || status === "CANCELLED") return "danger";
  if (status === "PROPOSED") return "warning";
  return "neutral";
}

function ApplicationOverview({
  applications,
}: {
  applications: StudentApplication[];
}) {
  const ui = useUiCopy();
  const pending = applications.filter((application) =>
    pendingStatuses.has(application.status),
  ).length;
  const interviews = applications.reduce(
    (total, application) =>
      total +
      (application.interviews?.filter(
        (interview) => interview.status === "PROPOSED",
      ).length ?? 0),
    0,
  );
  const completed = applications.filter((application) =>
    completedStatuses.has(application.status),
  ).length;

  const metrics = [
    {
      label: "Total applications",
      value: applications.length,
      icon: Briefcase,
      cardClass: "border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/80",
      badgeClass: "cm-icon-badge--violet",
    },
    {
      label: "In progress",
      value: pending,
      icon: Clock,
      cardClass: "border-sky-200/80 bg-gradient-to-br from-white via-white to-sky-50/80",
      badgeClass: "cm-icon-badge--sky",
    },
    {
      label: "Interview invitations",
      value: interviews,
      icon: CalendarDots,
      cardClass: "border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/80",
      badgeClass: "cm-icon-badge--amber",
    },
    {
      label: "Completed",
      value: completed,
      icon: CheckCircle,
      cardClass: "border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/80",
      badgeClass: "cm-icon-badge--emerald",
    },
  ];

  return (
    <section
      aria-label={ui("Application overview")}
      className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
    >
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.label} padding="sm" className={`min-w-0 ${metric.cardClass}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-600 sm:text-sm">
                  {ui(metric.label)}
                </p>
                <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                  {metric.value}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`cm-icon-badge size-10 ${metric.badgeClass}`}
              >
                <Icon size={20} weight="duotone" />
              </span>
            </div>
          </Card>
        );
      })}
    </section>
  );
}

function ApplicationTimeline({
  history,
}: {
  history: StudentApplicationStatusHistory[];
}) {
  const ui = useUiCopy();
  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5">
        <p className="text-sm font-medium text-[#5c6672]">
          {ui("No status changes have been recorded yet.")}
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {ui("Your submitted application is waiting for an employer update.")}
        </p>
      </div>
    );
  }

  return (
    <ol aria-label={ui("Application status timeline")} className="relative space-y-0">
      {history.map((entry, index) => {
        const isCurrent = index === history.length - 1;
        const isCompleted = index < history.length - 1;
        return (
          <li key={entry.id} className="relative flex gap-3 pb-5 last:pb-0">
            {index < history.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-slate-200"
              />
            )}
            <span
              aria-hidden="true"
              className={
                isCurrent
                  ? "relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#007c5a] text-white ring-4 ring-emerald-50"
                  : isCompleted
                    ? "relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"
                    : "relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-slate-500"
              }
            >
              {isCompleted ? (
                <CheckCircle size={15} weight="duotone" />
              ) : isCurrent ? (
                <Record size={14} weight="fill" />
              ) : (
                <Record size={12} weight="duotone" />
              )}
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={
                    isCurrent
                      ? "text-sm font-bold text-[#17212c]"
                      : "text-sm font-semibold text-[#5c6672]"
                  }
                >
                  {applicationStatusLabel(entry.toStatus)}
                </p>
                {isCurrent && (
                  <StatusBadge tone="success" className="px-2 py-0.5">
                    {ui("Current")}
                  </StatusBadge>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {formatDateTime(entry.createdAt)}
              </p>
              {entry.reason && (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm leading-5 text-[#5c6672]">
                  {entry.reason}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function meetingLink(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function InterviewInvitation({
  interview,
  application,
}: {
  interview: StudentInterview;
  application: StudentApplication;
}) {
  const ui = useUiCopy();
  const meetingUrl = meetingLink(interview.meetingUrl);
  const { refreshApplications } = useStudentApplications();
  const [pending, setPending] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackKind, setFeedbackKind] = useState<"success" | "error">(
    "success",
  );

  const respond = async (decision: "accept" | "decline") => {
    if (pending) return;
    setPending(true);
    setFeedback("");
    try {
      if (decision === "accept") {
        await acceptInterview(interview.id);
      } else {
        await declineInterview(interview.id, reason);
      }
      await refreshApplications();
      setDeclineOpen(false);
      setFeedbackKind("success");
      setFeedback(
        decision === "accept"
          ? "Interview invitation accepted."
          : "Interview invitation declined.",
      );
    } catch (error) {
      setFeedbackKind("error");
      setFeedback(interviewErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-700">
            {ui("Interview invitation")}
          </p>
          <h4 className="mt-2 text-base font-bold text-[#17212c]">
            {application.job.title}
          </h4>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <Buildings size={15} weight="duotone" className="text-emerald-600" aria-hidden="true" />
            {application.job.company.name}
          </p>
        </div>
        <StatusBadge tone={interviewStatusTone(interview.status)}>
          {interviewStatusLabel(interview.status)}
        </StatusBadge>
      </div>

      <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <CalendarDots
            className="mt-0.5 shrink-0 text-sky-600"
            size={17}
            weight="duotone"
            aria-hidden="true"
          />
          <span>
            <strong className="block font-semibold text-slate-900">{ui("Date and time")}</strong>
            {formatDateTime(interview.scheduledAt)}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Clock
            className="mt-0.5 shrink-0 text-indigo-600"
            size={17}
            weight="duotone"
            aria-hidden="true"
          />
          <span>
            <strong className="block font-semibold text-slate-900">{ui("Duration")}</strong>
            {interview.durationMin} {ui("minutes")}
          </span>
        </p>
        {interview.location && (
          <p className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 shrink-0 text-emerald-600"
              size={17}
              weight="duotone"
              aria-hidden="true"
            />
            <span>
              <strong className="block font-semibold text-slate-900">{ui("Location")}</strong>
              {interview.location}
            </span>
          </p>
        )}
        {meetingUrl && (
          <p className="flex items-start gap-2">
            <VideoCamera
              className="mt-0.5 shrink-0 text-teal-600"
              size={17}
              weight="duotone"
              aria-hidden="true"
            />
            <span>
              <strong className="block font-semibold text-slate-900">{ui("Meeting")}</strong>
              <a
                className="break-all font-semibold text-sky-800 underline underline-offset-2"
                href={meetingUrl}
                target="_blank"
                rel="noreferrer"
              >
                {ui("Open meeting link")}
              </a>
            </span>
          </p>
        )}
      </div>

      {interview.status === "ACCEPTED" && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-emerald-100 px-3 py-2 text-sm font-semibold text-emerald-800"
        >
          {ui("Interview invitation accepted.")}
        </p>
      )}
      {interview.status === "DECLINED" && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700"
        >
          {ui("Interview invitation declined.")}
        </p>
      )}

      {interview.status === "PROPOSED" && (
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => setDeclineOpen(true)}
          >
            {ui("Decline")}
          </Button>
          <Button
            size="sm"
            disabled={pending}
            onClick={() => void respond("accept")}
          >
            {pending ? ui("Submitting…") : ui("Accept invitation")}
          </Button>
        </div>
      )}

      {feedback && (
        <p
          role={feedbackKind === "error" ? "alert" : "status"}
          className={
            feedbackKind === "error"
              ? "mt-4 rounded-xl bg-rose-100 px-3 py-2 text-sm font-semibold text-rose-800"
              : "mt-4 rounded-xl bg-emerald-100 px-3 py-2 text-sm font-semibold text-emerald-800"
          }
        >
          {feedback}
        </p>
      )}

      {declineOpen && (
        <Modal
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={`decline-interview-${interview.id}`}
          onClose={() => {
            if (!pending) setDeclineOpen(false);
          }}
          className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-rose-700">
                {ui("Decline invitation")}
              </p>
              <h2
                id={`decline-interview-${interview.id}`}
                className="mt-2 text-xl font-bold text-[#17212c]"
              >
                {ui("Decline interview for")} {application.job.title}?
              </h2>
            </div>
            <button
              type="button"
              aria-label={ui("Close decline interview dialog")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
              disabled={pending}
              onClick={() => setDeclineOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <label
            className="mt-5 block text-sm font-semibold text-[#17212c]"
            htmlFor={`decline-reason-${interview.id}`}
          >
            {ui("Reason (optional)")}
          </label>
          <textarea
            id={`decline-reason-${interview.id}`}
            value={reason}
            maxLength={1000}
            disabled={pending}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 min-h-28 w-full resize-y rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#17212c] outline-none focus:border-[#007c5a] focus:ring-2 focus:ring-emerald-100"
            placeholder={ui("Share a brief reason with the employer")}
          />
          <p className="mt-2 text-right text-xs text-slate-500">
            {reason.length}/1000
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setDeclineOpen(false)}
            >
              {ui("Keep invitation")}
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => void respond("decline")}
            >
              {pending ? ui("Submitting…") : ui("Confirm decline")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ApplicationCard({
  application,
  expanded,
  onToggle,
}: {
  application: StudentApplication;
  expanded: boolean;
  onToggle: () => void;
}) {
  const ui = useUiCopy();
  const history = chronologicalStatusHistory(application);
  const interviews = application.interviews ?? [];

  return (
    <Card
      as="article"
      padding="lg"
      className="min-w-0 overflow-hidden border border-slate-200/80"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="cm-icon-badge cm-icon-badge--teal size-11"
            >
              <Buildings size={22} weight="duotone" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
                {application.job.company.name}
              </p>
              <h3 className="mt-1 text-xl font-bold leading-tight tracking-tight text-slate-950">
                {application.job.title}
              </h3>
            </div>
          </div>
          <StatusBadge tone={statusTone(application.status)}>
            {applicationStatusLabel(application.status)}
          </StatusBadge>
        </div>

        <div className="grid gap-2 border-y border-slate-100 py-3 text-sm text-slate-600 sm:grid-cols-2">
          <p className="flex items-center gap-2">
            <CalendarDots size={16} weight="duotone" className="text-sky-600" aria-hidden="true" />
            {ui("Applied")} {formatDate(application.submittedAt)}
          </p>
          <p className="flex items-center gap-2 sm:justify-end">
            <ArrowsClockwise size={16} weight="duotone" className="text-indigo-600" aria-hidden="true" />
            {ui("Updated")} {formatDate(lastUpdated(application))}
          </p>
        </div>

        {interviews.map((interview) => (
          <InterviewInvitation
            key={interview.id}
            interview={interview}
            application={application}
          />
        ))}

        <div>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`application-history-${application.id}`}
            onClick={onToggle}
            className="flex min-h-11 w-full items-center justify-between rounded-xl px-1 text-left text-sm font-bold text-slate-900 outline-none hover:text-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span className="flex items-center gap-2">
              <Clock size={17} weight="duotone" className="text-indigo-500" aria-hidden="true" />
              {ui("Status history")}
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                {history.length}
              </span>
            </span>
            <CaretDown
              size={18}
              weight="bold"
              aria-hidden="true"
              className={
                expanded
                  ? "rotate-180 text-emerald-700 transition-transform"
                  : "text-slate-400 transition-transform"
              }
            />
          </button>
          {expanded && (
            <div
              id={`application-history-${application.id}`}
              className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <ApplicationTimeline history={history} />
            </div>
          )}
        </div>

        <StudentJobApplicationAction
          jobId={application.jobId}
          jobTitle={application.job.title}
        />
      </div>
    </Card>
  );
}

export function StudentApplicationsPage() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const {
    applications,
    loadState,
    loadError,
    refreshApplications,
  } = useStudentApplications();
  const [filter, setFilter] = useState<ApplicationFilter>("all");
  const [view, setView] = useState<KanbanViewMode>("list");
  const [query, setQuery] = useState("");
  const [expandedApplicationId, setExpandedApplicationId] = useState<
    string | null
  >(null);

  const statusFilteredApplications = applications.filter((application) => {
    if (filter === "pending")
      return pendingStatuses.has(application.status);
    if (filter === "completed")
      return completedStatuses.has(application.status);
    if (filter === "interviews")
      return application.interviews?.some(
        (interview) =>
          interview.status === "PROPOSED" ||
          interview.status === "ACCEPTED",
      );
    return true;
  });
  const filteredApplications = filterAndSortStudentApplications(statusFilteredApplications, query);

  const filterOptions: Array<{
    value: ApplicationFilter;
    label: string;
  }> = [
    { value: "all", label: tx("All applications", "Tất cả đơn") },
    { value: "pending", label: tx("In progress", "Đang xử lý") },
    { value: "interviews", label: tx("Interviews", "Phỏng vấn") },
    { value: "completed", label: tx("Completed", "Hoàn tất") },
  ];
  const applicationsByLane = groupByApplicationLane(filteredApplications);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="cm-badge cm-badge--success text-[11px] uppercase tracking-[0.12em]">
            <Briefcase size={13} weight="duotone" aria-hidden="true" />
            {tx("Application tracking", "Theo dõi ứng tuyển")}
          </p>
          <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
            {tx("My applications", "Đơn ứng tuyển của tôi")}
          </h2>
          <p className="mt-2.5 max-w-2xl leading-7 text-[var(--cm-muted)]">
            {tx(
              "Follow every update, review employer decisions, and respond to interview invitations in one place.",
              "Theo dõi mọi cập nhật trạng thái, xem phản hồi nhà tuyển dụng và xác nhận lịch phỏng vấn tại một nơi.",
            )}
          </p>
        </div>
        {loadState === "ready" && applications.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void refreshApplications()}
            icon={<ArrowsClockwise size={15} weight="bold" aria-hidden="true" />}
          >
            {tx("Refresh", "Làm mới")}
          </Button>
        )}
      </header>

      {loadState === "loading" && (
        <Card padding="lg">
          <div role="status" className="flex items-center gap-3 text-[var(--cm-muted)]">
            <ArrowsClockwise
              size={18}
              weight="bold"
              aria-hidden="true"
              className="animate-spin text-[var(--cm-teal)]"
            />
            <span className="font-semibold">
              {tx("Loading your applications…", "Đang tải đơn ứng tuyển của bạn…")}
            </span>
          </div>
        </Card>
      )}

      {loadState === "error" && (
        <Card padding="lg" className="border border-rose-200 bg-rose-50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <WarningCircle
                size={22}
                weight="duotone"
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-rose-700"
              />
              <div>
                <h3 className="font-bold text-rose-900">
                  {ui("Application status could not be loaded")}
                </h3>
                <p role="alert" className="mt-1 text-sm text-rose-800">
                  {ui(loadError)}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshApplications()}
              icon={<ArrowsClockwise size={15} weight="bold" aria-hidden="true" />}
            >
              {ui("Try again")}
            </Button>
          </div>
        </Card>
      )}

      {loadState === "ready" && (
        <>
          <ApplicationOverview applications={applications} />

          {applications.length === 0 ? (
            <Card padding="lg" className="text-center">
              <span
                aria-hidden="true"
                className="cm-icon-badge cm-icon-badge--teal mx-auto size-14"
              >
                <Tray size={28} weight="duotone" />
              </span>
              <h3 className="mt-4 text-xl font-bold text-[#17212c]">
                {ui("No applications yet")}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5c6672]">
                {ui("Your submitted applications will appear here with their latest status and interview invitations.")}
              </p>
              <a
                className="cm-btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold"
                href="/student?section=jobs"
              >
                {ui("Find jobs")}
                <ArrowUpRight aria-hidden="true" size={15} />
              </a>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="relative min-w-0 flex-1 basis-64">
                <span className="sr-only">{ui("Search applications by job or company")}</span>
                <MagnifyingGlass aria-hidden="true" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  maxLength={100}
                  onChange={(event) => setQuery(event.target.value.slice(0, 100))}
                  placeholder={ui("Search applications")}
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                />
              </label>
              <nav
                aria-label={ui("Filter applications")}
                className="flex gap-2 overflow-x-auto pb-1"
              >
                {filterOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={filter === option.value}
                    onClick={() => setFilter(option.value)}
                    className={
                      filter === option.value
                        ? "min-h-10 shrink-0 rounded-full bg-[#17212c] px-4 text-sm font-bold text-white"
                        : "min-h-10 shrink-0 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-[#5c6672] hover:border-slate-300 hover:text-[#17212c]"
                    }
                  >
                    {ui(option.label)}
                  </button>
                ))}
              </nav>
              <KanbanViewToggle value={view} onChange={setView} />
              </div>

              {view === "kanban" ? (
                <>
                <KanbanBoard
                  label={ui("Application status board")}
                  description={ui("Your applications are grouped by their current server-reported status.")}
                >
                  {APPLICATION_LANES.map((lane) => {
                    const items = applicationsByLane[lane.id];
                    return (
                      <KanbanColumn
                        key={lane.id}
                        id={`student-${lane.id.toLowerCase()}`}
                        label={lane.studentLabel}
                        count={items.length}
                        itemsCount={items.length}
                        emptyMessage={ui("No applications in this status.")}
                      >
                        {items.map((application) => (
                          <KanbanCard key={application.id} label={`${application.job.title} — ${lane.studentLabel}`}>
                            <p className="font-bold text-slate-950">{application.job.title}</p>
                            <p className="mt-1 text-sm text-slate-600">{application.job.company.name}</p>
                            {application.job.location ? <p className="mt-1 text-xs text-slate-500">{application.job.location}</p> : null}
                            <p className="mt-3 text-xs text-slate-500">{ui("Applied")}: {formatDate(application.submittedAt)}</p>
                            <button
                              type="button"
                              className="mt-3 min-h-10 text-sm font-semibold text-emerald-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
                              onClick={() => setExpandedApplicationId(application.id)}
                            >
                              {ui("View application details")}
                            </button>
                            {expandedApplicationId === application.id ? (
                              <div className="mt-3 border-t border-slate-100 pt-3">
                                <ApplicationCard
                                  application={application}
                                  expanded
                                  onToggle={() => setExpandedApplicationId(null)}
                                />
                              </div>
                            ) : null}
                          </KanbanCard>
                        ))}
                      </KanbanColumn>
                    );
                  })}
                </KanbanBoard>
                <KanbanSavedJobsSection />
                </>
              ) : filteredApplications.length === 0 ? (
                <Card padding="lg" className="text-center">
                  <p className="font-bold text-[#17212c]">
                    {ui("No applications match this view")}
                  </p>
                  <p className="mt-2 text-sm text-[#5c6672]">
                    {ui("Try another filter to view your application activity.")}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-4"
                    onClick={() => setFilter("all")}
                  >
                    {ui("Show all applications")}
                  </Button>
                </Card>
              ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                  {filteredApplications.map((application) => (
                    <ApplicationCard
                      key={application.id}
                      application={application}
                      expanded={expandedApplicationId === application.id}
                      onToggle={() =>
                        setExpandedApplicationId((current) =>
                          current === application.id ? null : application.id,
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
