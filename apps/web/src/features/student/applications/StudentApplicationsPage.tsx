import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  Inbox,
  MapPin,
  RefreshCw,
  Video,
  X,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { StatusBadge } from "../../../components/ui/StatusBadge";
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
      icon: BriefcaseBusiness,
      iconClass: "bg-emerald-50 text-[#007c5a]",
    },
    {
      label: "In progress",
      value: pending,
      icon: Clock3,
      iconClass: "bg-sky-50 text-sky-700",
    },
    {
      label: "Interview invitations",
      value: interviews,
      icon: CalendarDays,
      iconClass: "bg-amber-50 text-amber-700",
    },
    {
      label: "Completed",
      value: completed,
      icon: CheckCircle2,
      iconClass: "bg-violet-50 text-violet-700",
    },
  ];

  return (
    <section
      aria-label="Application overview"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.label} padding="sm" className="min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#5c6672] sm:text-sm">
                  {metric.label}
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-[#17212c]">
                  {metric.value}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${metric.iconClass}`}
              >
                <Icon size={18} strokeWidth={2} />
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
  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5">
        <p className="text-sm font-medium text-[#5c6672]">
          No status changes have been recorded yet.
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Your submitted application is waiting for an employer update.
        </p>
      </div>
    );
  }

  return (
    <ol aria-label="Application status timeline" className="relative space-y-0">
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
                <CheckCircle2 size={14} strokeWidth={2.5} />
              ) : isCurrent ? (
                <CircleDot size={14} strokeWidth={2.5} />
              ) : (
                <CircleDot size={12} />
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
                    Current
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
            Interview invitation
          </p>
          <h4 className="mt-2 text-base font-bold text-[#17212c]">
            {application.job.title}
          </h4>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5c6672]">
            <Building2 size={14} aria-hidden="true" />
            {application.job.company.name}
          </p>
        </div>
        <StatusBadge tone={interviewStatusTone(interview.status)}>
          {interviewStatusLabel(interview.status)}
        </StatusBadge>
      </div>

      <div className="mt-4 grid gap-2 text-sm text-[#5c6672] sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <CalendarDays
            className="mt-0.5 shrink-0 text-sky-700"
            size={16}
            aria-hidden="true"
          />
          <span>
            <strong className="block font-semibold text-[#17212c]">Date and time</strong>
            {formatDateTime(interview.scheduledAt)}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Clock3
            className="mt-0.5 shrink-0 text-sky-700"
            size={16}
            aria-hidden="true"
          />
          <span>
            <strong className="block font-semibold text-[#17212c]">Duration</strong>
            {interview.durationMin} minutes
          </span>
        </p>
        {interview.location && (
          <p className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 shrink-0 text-sky-700"
              size={16}
              aria-hidden="true"
            />
            <span>
              <strong className="block font-semibold text-[#17212c]">Location</strong>
              {interview.location}
            </span>
          </p>
        )}
        {meetingUrl && (
          <p className="flex items-start gap-2">
            <Video
              className="mt-0.5 shrink-0 text-sky-700"
              size={16}
              aria-hidden="true"
            />
            <span>
              <strong className="block font-semibold text-[#17212c]">Meeting</strong>
              <a
                className="break-all font-semibold text-sky-800 underline underline-offset-2"
                href={meetingUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open meeting link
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
          Interview invitation accepted.
        </p>
      )}
      {interview.status === "DECLINED" && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700"
        >
          Interview invitation declined.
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
            Decline
          </Button>
          <Button
            size="sm"
            disabled={pending}
            onClick={() => void respond("accept")}
          >
            {pending ? "Submitting…" : "Accept invitation"}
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
                Decline invitation
              </p>
              <h2
                id={`decline-interview-${interview.id}`}
                className="mt-2 text-xl font-bold text-[#17212c]"
              >
                Decline interview for {application.job.title}?
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close decline interview dialog"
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
            Reason (optional)
          </label>
          <textarea
            id={`decline-reason-${interview.id}`}
            value={reason}
            maxLength={1000}
            disabled={pending}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 min-h-28 w-full resize-y rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#17212c] outline-none focus:border-[#007c5a] focus:ring-2 focus:ring-emerald-100"
            placeholder="Share a brief reason with the employer"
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
              Keep invitation
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => void respond("decline")}
            >
              {pending ? "Submitting…" : "Confirm decline"}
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
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-[#007c5a]"
            >
              <Building2 size={21} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-[0.12em] text-[#007c5a]">
                {application.job.company.name}
              </p>
              <h3 className="mt-1 text-xl font-bold leading-tight tracking-tight text-[#17212c]">
                {application.job.title}
              </h3>
            </div>
          </div>
          <StatusBadge tone={statusTone(application.status)}>
            {applicationStatusLabel(application.status)}
          </StatusBadge>
        </div>

        <div className="grid gap-2 border-y border-slate-100 py-3 text-sm text-[#5c6672] sm:grid-cols-2">
          <p className="flex items-center gap-2">
            <CalendarDays size={15} className="text-slate-400" aria-hidden="true" />
            Applied {formatDate(application.submittedAt)}
          </p>
          <p className="flex items-center gap-2 sm:justify-end">
            <RefreshCw size={15} className="text-slate-400" aria-hidden="true" />
            Updated {formatDate(lastUpdated(application))}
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
            className="flex min-h-11 w-full items-center justify-between rounded-xl px-1 text-left text-sm font-bold text-[#17212c] outline-none hover:text-[#007c5a] focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span className="flex items-center gap-2">
              <Clock3 size={17} className="text-slate-400" aria-hidden="true" />
              Status history
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {history.length}
              </span>
            </span>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={
                expanded
                  ? "rotate-180 text-[#007c5a] transition-transform"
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
  const {
    applications,
    loadState,
    loadError,
    refreshApplications,
  } = useStudentApplications();
  const [filter, setFilter] = useState<ApplicationFilter>("all");
  const [expandedApplicationId, setExpandedApplicationId] = useState<
    string | null
  >(null);

  const filteredApplications = applications.filter((application) => {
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

  const filterOptions: Array<{
    value: ApplicationFilter;
    label: string;
  }> = [
    { value: "all", label: "All applications" },
    { value: "pending", label: "In progress" },
    { value: "interviews", label: "Interviews" },
    { value: "completed", label: "Completed" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold text-[#007c5a]">
            Application tracking
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#17212c]">
            My applications
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-[#5c6672]">
            Follow every update, review employer decisions, and respond to
            interview invitations in one place.
          </p>
        </div>
        {loadState === "ready" && applications.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void refreshApplications()}
            icon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        )}
      </header>

      {loadState === "loading" && (
        <Card padding="lg">
          <div role="status" className="flex items-center gap-3 text-[#5c6672]">
            <RefreshCw
              size={18}
              aria-hidden="true"
              className="animate-spin"
            />
            <span className="font-semibold">Loading your applications…</span>
          </div>
        </Card>
      )}

      {loadState === "error" && (
        <Card padding="lg" className="border border-rose-200 bg-rose-50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                size={20}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-rose-700"
              />
              <div>
                <h3 className="font-bold text-rose-900">
                  Application status could not be loaded
                </h3>
                <p role="alert" className="mt-1 text-sm text-rose-800">
                  {loadError}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshApplications()}
              icon={<RefreshCw size={15} aria-hidden="true" />}
            >
              Try again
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
                className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-[#007c5a]"
              >
                <Inbox size={26} />
              </span>
              <h3 className="mt-4 text-xl font-bold text-[#17212c]">
                No applications yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5c6672]">
                Your submitted applications will appear here with their latest
                status and interview invitations.
              </p>
              <a
                className="cm-btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold"
                href="/student?section=jobs"
              >
                Find jobs
                <ArrowUpRight aria-hidden="true" size={15} />
              </a>
            </Card>
          ) : (
            <>
              <nav
                aria-label="Filter applications"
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
                    {option.label}
                  </button>
                ))}
              </nav>

              {filteredApplications.length === 0 ? (
                <Card padding="lg" className="text-center">
                  <p className="font-bold text-[#17212c]">
                    No applications match this view
                  </p>
                  <p className="mt-2 text-sm text-[#5c6672]">
                    Try another filter to view your application activity.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-4"
                    onClick={() => setFilter("all")}
                  >
                    Show all applications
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
