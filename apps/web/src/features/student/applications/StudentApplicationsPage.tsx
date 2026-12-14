import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useRef, useState } from "react";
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
  MagnifyingGlass,
  ArrowsClockwise,
  VideoCamera,
  WarningCircle,
  X,
  Record,
  Sparkle,
} from "@phosphor-icons/react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import {
  KanbanBoard,
  KanbanCard,
  KanbanColumn,
  KanbanViewToggle,
  type KanbanViewMode,
} from "../../../components/ui/KanbanView";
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
  startRejectionAnalysis,
  getRejectionAnalysis,
  getRejectionImprovements,
  generateRejectionImprovement,
  updateRejectionImprovementDraft,
  approveRejectionImprovement,
  completeRejectionImprovement,
  type StudentApplication,
  type StudentApplicationStatus,
  type StudentInterview,
  type StudentApplicationStatusHistory,
  type RejectionAnalysis,
  type RejectionImprovementTask,
  type RejectionImprovementType,
  type RejectionImprovementVersion,
} from "./studentApplicationApi";
import { ApiError } from "../../../shared/api";
import { rejectionAnalysisErrorMessage } from "../studentErrors";
import {
  APPLICATION_LANES,
  completedStatuses,
  declinedStatuses,
  filterAndSortStudentApplications,
  groupByApplicationLane,
  pendingStatuses,
} from "./studentApplicationViewUtils";

type ApplicationFilter =
  "all" | "pending" | "interviews" | "completed" | "declined";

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

function submittedCvText(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [item];
    if (typeof item !== "object" || item === null || Array.isArray(item))
      return [];
    const record = item as Record<string, unknown>;
    const text = [record.name, record.title, record.description]
      .find((part) => typeof part === "string" && part.trim());
    return typeof text === "string" ? [text] : [];
  });
}

function statusTone(
  status: StudentApplicationStatus,
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "ACCEPTED") return "success";
  if (status === "REJECTED" || status === "DECLINED" || status === "WITHDRAWN")
    return "danger";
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

const improvementOptions: {
  type: RejectionImprovementType;
  titleEn: string;
  titleVi: string;
  suggestionEn: string;
  suggestionVi: string;
}[] = [
  {
    type: "CV",
    titleEn: "CV preview",
    titleVi: "Bản xem trước CV",
    suggestionEn: "Tailor the submitted CV to this role.",
    suggestionVi: "Điều chỉnh CV đã nộp cho vị trí này.",
  },
  {
    type: "STAR",
    titleEn: "STAR examples",
    titleVi: "Ví dụ STAR",
    suggestionEn: "Prepare structured examples for future interviews.",
    suggestionVi: "Chuẩn bị ví dụ có cấu trúc cho các buổi phỏng vấn.",
  },
  {
    type: "COVER_LETTER",
    titleEn: "Cover letter",
    titleVi: "Thư ứng tuyển",
    suggestionEn: "Draft a personalized letter for a future application.",
    suggestionVi: "Soạn thư cá nhân hóa cho lần ứng tuyển tiếp theo.",
  },
];

function improvementErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "IMPROVEMENT_GENERATION_IN_PROGRESS")
      return "This preview is already being generated. Refresh its status shortly.";
    if (error.code === "AI_CONSENT_REQUIRED")
      return "External AI processing requires explicit consent. Retry the rejection analysis with consent enabled.";
    if (error.code === "AI_TIMEOUT")
      return "Preview generation took longer than expected. Refresh the preview list before retrying.";
    if (error.code === "AI_INVALID_RESPONSE")
      return "The AI service returned an invalid preview. You can retry generation.";
    if (
      error.code === "AI_UNAVAILABLE" ||
      error.code === "AI_CONFIGURATION_ERROR" ||
      error.code === "AI_BUSY"
    )
      return "The AI preview service is temporarily unavailable. Please try again later.";
  }
  return rejectionAnalysisErrorMessage(error);
}

function improvementContentText(
  type: RejectionImprovementType,
  content: Record<string, unknown>,
): string {
  if (type === "COVER_LETTER")
    return typeof content.content === "string" ? content.content : "";
  if (type === "CV") {
    const rewrites = Array.isArray(content.projectRewrites)
      ? content.projectRewrites
          .filter(
            (item): item is Record<string, unknown> =>
              typeof item === "object" && item !== null && !Array.isArray(item),
          )
          .map((item) => String(item.description ?? ""))
      : [];
    return [
      String(content.professionalSummary ?? ""),
      ...rewrites,
      ...(Array.isArray(content.featuredSkills)
        ? content.featuredSkills.map(String)
        : []),
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  const examples = Array.isArray(content.examples) ? content.examples : [];
  return examples
    .map((item) => {
      if (typeof item !== "object" || item === null || Array.isArray(item))
        return "";
      const example = item as Record<string, unknown>;
      return ["situation", "task", "action", "result"]
        .map((key) => `${key.toUpperCase()}: ${String(example[key] ?? "")}`)
        .join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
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
  const declined = applications.filter((application) =>
    declinedStatuses.has(application.status),
  ).length;

  const metrics = [
    {
      label: "Total applications",
      value: applications.length,
      icon: Briefcase,
      cardClass:
        "border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/80",
      badgeClass: "cm-icon-badge--violet",
    },
    {
      label: "In progress",
      value: pending,
      icon: Clock,
      cardClass:
        "border-sky-200/80 bg-gradient-to-br from-white via-white to-sky-50/80",
      badgeClass: "cm-icon-badge--sky",
    },
    {
      label: "Interview invitations",
      value: interviews,
      icon: CalendarDots,
      cardClass:
        "border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/80",
      badgeClass: "cm-icon-badge--amber",
    },
    {
      label: "Completed",
      value: completed,
      icon: CheckCircle,
      cardClass:
        "border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/80",
      badgeClass: "cm-icon-badge--emerald",
    },
    {
      label: "Declined",
      value: declined,
      icon: WarningCircle,
      cardClass:
        "border-rose-200/80 bg-gradient-to-br from-white via-white to-rose-50/80",
      badgeClass: "cm-icon-badge--rose",
    },
  ];

  return (
    <section
      aria-label={ui("Application overview")}
      className="grid grid-cols-2 gap-3.5 lg:grid-cols-5"
    >
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card
            key={metric.label}
            padding="sm"
            className={`min-w-0 ${metric.cardClass}`}
          >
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
    <ol
      aria-label={ui("Application status timeline")}
      className="relative space-y-0"
    >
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
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`,
    );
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
            <Buildings
              size={15}
              weight="duotone"
              className="text-emerald-600"
              aria-hidden="true"
            />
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
            <strong className="block font-semibold text-slate-900">
              {ui("Date and time")}
            </strong>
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
            <strong className="block font-semibold text-slate-900">
              {ui("Duration")}
            </strong>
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
              <strong className="block font-semibold text-slate-900">
                {ui("Location")}
              </strong>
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
              <strong className="block font-semibold text-slate-900">
                {ui("Meeting")}
              </strong>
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

type ImprovementTaskCardProps = {
  type: RejectionImprovementType;
  title: string;
  submittedCvSnapshot: Record<string, unknown> | null | undefined;
  task: RejectionImprovementTask | undefined;
  selectedVersion: number | undefined;
  content: Record<string, unknown> | undefined;
  busy: boolean;
  tx: ReturnType<typeof useI18n>["tx"];
  onVersionChange: (version: RejectionImprovementVersion) => void;
  onContentChange: (content: Record<string, unknown>) => void;
  onSave: (version: RejectionImprovementVersion) => void;
  onApprove: (version: RejectionImprovementVersion) => void;
  onComplete: (version: number) => void;
  onCopy: (content: Record<string, unknown>) => void;
};

function ImprovementTaskCard({
  type,
  title,
  submittedCvSnapshot,
  task,
  selectedVersion,
  content,
  busy,
  tx,
  onVersionChange,
  onContentChange,
  onSave,
  onApprove,
  onComplete,
  onCopy,
}: ImprovementTaskCardProps) {
  const activeVersion = selectedVersion ?? task?.currentVersion;
  const version = task?.versions.find((item) => item.version === activeVersion);
  const editable =
    version?.status === "PREVIEW_READY" &&
    version.version === task?.currentVersion;
  const draft = content ?? version?.editedContent ?? version?.content;
  const examples = Array.isArray(draft?.examples)
    ? draft.examples.filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null && !Array.isArray(item),
      )
    : [];
  const projectOrder = Array.isArray(draft?.projectOrder)
    ? draft.projectOrder.filter(
        (item): item is string => typeof item === "string",
      )
    : [];
  const rewriteOrder = new Map(
    projectOrder.map((sourceId, index) => [sourceId, index]),
  );
  const rewrites = Array.isArray(draft?.projectRewrites)
    ? draft.projectRewrites
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null && !Array.isArray(item),
        )
        .sort(
          (left, right) =>
            (rewriteOrder.get(String(left.sourceId)) ??
              Number.MAX_SAFE_INTEGER) -
            (rewriteOrder.get(String(right.sourceId)) ??
              Number.MAX_SAFE_INTEGER),
        )
    : [];
  const missingInformation = Array.isArray(draft?.missingInformation)
    ? draft.missingInformation.filter(
        (item): item is string => typeof item === "string",
      )
    : [];
  const originalCvSections = [
    {
      label: tx("Professional summary", "Tóm tắt nghề nghiệp"),
      values:
        typeof submittedCvSnapshot?.careerGoal === "string"
          ? [submittedCvSnapshot.careerGoal]
          : [],
    },
    {
      label: tx("Skills", "Kỹ năng"),
      values: submittedCvText(submittedCvSnapshot?.skills),
    },
    {
      label: tx("Education", "Học vấn"),
      values: submittedCvText(submittedCvSnapshot?.education),
    },
    {
      label: tx("Experience", "Kinh nghiệm"),
      values: submittedCvText(submittedCvSnapshot?.experience),
    },
    {
      label: tx("Projects", "Dự án"),
      values: submittedCvText(submittedCvSnapshot?.projects),
    },
    {
      label: tx("Certificates", "Chứng chỉ"),
      values: submittedCvText(submittedCvSnapshot?.certificates),
    },
  ].filter((section) => section.values.length > 0);

  const updateText = (key: string, value: string) =>
    onContentChange({ ...(draft ?? {}), [key]: value });

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-bold text-slate-900">{title}</p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
          {task?.status ?? "NOT_STARTED"}
        </span>
      </div>
      {task?.status === "GENERATING" && (
        <p role="status" className="mt-2 text-xs text-violet-800">
          {tx("Generating preview…", "Đang tạo bản xem trước…")}
        </p>
      )}
      {task?.status === "FAILED" && (
        <p role="alert" className="mt-2 text-xs text-rose-700">
          {tx(
            "The previous generation failed. Select this task and retry.",
            "Lần tạo trước không thành công. Hãy chọn tác vụ này để thử lại.",
          )}
        </p>
      )}

      {task && task.versions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">
            {tx("Version history", "Lịch sử phiên bản")}
          </label>
          <select
            value={version?.version ?? task.currentVersion}
            onChange={(event) => {
              const next = task.versions.find(
                (item) => item.version === Number(event.target.value),
              );
              if (next) onVersionChange(next);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            {task.versions.map((item) => (
              <option key={item.id} value={item.version}>
                {tx("Version", "Phiên bản")} {item.version} · {item.status}
              </option>
            ))}
          </select>
        </div>
      )}

      {version && draft && (
        <div className="mt-3 space-y-3">
          {type === "CV" && (
            <div className="grid gap-3 lg:grid-cols-2">
              <section className="rounded-lg bg-slate-50 p-3">
                <h4 className="text-xs font-bold text-slate-800">
                  {tx("Original submitted CV", "CV gốc đã nộp")}
                </h4>
                {originalCvSections.length > 0 ? (
                  <div className="mt-2 space-y-3">
                    {originalCvSections.map((section) => (
                      <div key={section.label}>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {section.label}
                        </p>
                        <ul className="mt-1 list-inside list-disc space-y-1 text-xs leading-5 text-slate-700">
                          {section.values.map((value, index) => (
                            <li key={`${section.label}-${index}`}>{value}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-5 text-slate-600">
                    {tx(
                      "The extracted original CV summary is unavailable.",
                      "Không có bản tóm tắt CV gốc đã trích xuất.",
                    )}
                  </p>
                )}
              </section>
              <section className="space-y-3">
                <h4 className="text-xs font-bold text-slate-800">
                  {tx("AI-improved CV draft", "Bản nháp CV do AI cải thiện")}
                </h4>
                <label className="block text-xs font-bold text-slate-700">
                  {tx("Professional summary", "Tóm tắt nghề nghiệp")}
                  <textarea
                    value={String(draft.professionalSummary ?? "")}
                    onChange={(event) =>
                      updateText("professionalSummary", event.target.value)
                    }
                    disabled={!editable || busy}
                    rows={4}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal leading-6 text-slate-800 disabled:bg-slate-50"
                  />
                </label>
                {rewrites.map((rewrite, index) => (
                  <label
                    key={String(rewrite.sourceId ?? index)}
                    className="block text-xs font-bold text-slate-700"
                  >
                    {tx("Project", "Dự án")} {index + 1}
                    <textarea
                      value={String(rewrite.description ?? "")}
                      onChange={(event) =>
                        onContentChange({
                          ...draft,
                          projectRewrites: rewrites.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, description: event.target.value }
                              : item,
                          ),
                        })
                      }
                      disabled={!editable || busy}
                      rows={3}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal leading-6 text-slate-800 disabled:bg-slate-50"
                    />
                  </label>
                ))}
                <label className="block text-xs font-bold text-slate-700">
                  {tx(
                    "Featured skills (comma separated)",
                    "Kỹ năng đề xuất (phân tách bằng dấu phẩy)",
                  )}
                  <input
                    value={
                      Array.isArray(draft.featuredSkills)
                        ? draft.featuredSkills.map(String).join(", ")
                        : ""
                    }
                    onChange={(event) =>
                      onContentChange({
                        ...draft,
                        featuredSkills: event.target.value
                          .split(",")
                          .map((skill) => skill.trim())
                          .filter(Boolean),
                      })
                    }
                    disabled={!editable || busy}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-800 disabled:bg-slate-50"
                  />
                </label>
              </section>
            </div>
          )}

          {type === "STAR" && (
            <div className="space-y-3">
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
                {tx(
                  "This STAR draft is saved in this assistant's version history; it is not added to a separate Interview Preparation area.",
                  "Bản STAR này được lưu trong lịch sử phiên bản của trợ lý; chưa được thêm vào khu vực Chuẩn bị phỏng vấn riêng.",
                )}
              </p>
              {examples.map((example, index) => (
                <div
                  key={String(example.sourceId ?? index)}
                  className="rounded-lg bg-slate-50 p-3"
                >
                  {(["situation", "task", "action", "result"] as const).map(
                    (field) => (
                      <label
                        key={field}
                        className="mt-2 block text-xs font-bold capitalize text-slate-700 first:mt-0"
                      >
                        {field}
                        <textarea
                          value={String(example[field] ?? "")}
                          onChange={(event) =>
                            onContentChange({
                              ...draft,
                              examples: examples.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, [field]: event.target.value }
                                  : item,
                              ),
                            })
                          }
                          disabled={!editable || busy}
                          rows={2}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal leading-6 text-slate-800 disabled:bg-slate-100"
                        />
                      </label>
                    ),
                  )}
                  {Array.isArray(example.missingInformation) &&
                    example.missingInformation.length > 0 && (
                      <p className="mt-2 text-xs leading-5 text-amber-800">
                        {example.missingInformation.map(String).join(" ")}
                      </p>
                    )}
                </div>
              ))}
            </div>
          )}

          {type === "COVER_LETTER" && (
            <label className="block text-xs font-bold text-slate-700">
              {tx(
                "Editable cover letter preview",
                "Bản xem trước thư có thể chỉnh sửa",
              )}
              <textarea
                value={String(draft.content ?? "")}
                onChange={(event) => updateText("content", event.target.value)}
                disabled={!editable || busy}
                rows={12}
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm font-normal leading-6 text-slate-800 disabled:bg-slate-50"
              />
            </label>
          )}

          {missingInformation.length > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
              <p className="font-bold">
                {tx(
                  "Verify or add these details:",
                  "Hãy xác minh hoặc bổ sung:",
                )}
              </p>
              <ul className="mt-1 list-inside list-disc">
                {missingInformation.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="soft"
              disabled={busy}
              onClick={() => onCopy(draft)}
            >
              {tx("Copy preview", "Sao chép bản xem trước")}
            </Button>
            {editable && (
              <>
                <Button
                  size="sm"
                  variant="soft"
                  disabled={busy}
                  onClick={() => onSave(version)}
                >
                  {tx("Save edits", "Lưu chỉnh sửa")}
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => onApprove(version)}
                >
                  {tx(
                    "Approve and save this version",
                    "Phê duyệt và lưu phiên bản này",
                  )}
                </Button>
              </>
            )}
            {version.status === "APPROVED" &&
              version.version === task?.currentVersion && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => onComplete(version.version)}
                >
                  {type === "STAR"
                    ? tx(
                        "Save STAR in improvement history",
                        "Lưu bản STAR vào lịch sử cải thiện",
                      )
                    : tx(
                        "Save approved version",
                        "Lưu phiên bản đã phê duyệt",
                      )}
                </Button>
              )}
            {version.status === "COMPLETED" && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <CheckCircle size={16} aria-hidden="true" />
                {tx("Completed", "Đã hoàn thành")}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function RejectionAssistant({
  application,
}: {
  application: StudentApplication;
}) {
  const { tx } = useI18n();
  const [analysis, setAnalysis] = useState<RejectionAnalysis | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [improvementTasks, setImprovementTasks] = useState<
    RejectionImprovementTask[]
  >([]);
  const [selectedTypes, setSelectedTypes] = useState<
    Set<RejectionImprovementType>
  >(new Set());
  const [selectedVersions, setSelectedVersions] = useState<
    Partial<Record<RejectionImprovementType, number>>
  >({});
  const [editedContent, setEditedContent] = useState<
    Partial<Record<RejectionImprovementType, Record<string, unknown>>>
  >({});
  const [improvementBusy, setImprovementBusy] = useState(false);
  const [improvementError, setImprovementError] = useState("");
  const [improvementNotice, setImprovementNotice] = useState("");
  const improvementOperationInFlight = useRef(false);
  const analysisRequestInFlight = useRef(false);
  const analysisReady =
    analysis?.status === "COMPLETED" && analysis.result !== null;
  const analysisPending =
    analysis?.status === "QUEUED" || analysis?.status === "PROCESSING";

  useEffect(() => {
    let active = true;
    void getRejectionAnalysis(application.id)
      .then((value) => {
        if (active) setAnalysis(value);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        if (
          loadError instanceof ApiError &&
          loadError.code === "REJECTION_ANALYSIS_NOT_FOUND"
        ) {
          setAnalysis(null);
          return;
        }
        setError(rejectionAnalysisErrorMessage(loadError));
      });
    return () => {
      active = false;
    };
  }, [application.id]);

  useEffect(() => {
    if (!analysisPending) return;
    const timer = window.setInterval(() => {
      void getRejectionAnalysis(application.id)
        .then(setAnalysis)
        .catch((nextError: unknown) =>
          setError(rejectionAnalysisErrorMessage(nextError)),
        );
    }, 2000);
    return () => window.clearInterval(timer);
  }, [analysisPending, application.id]);

  useEffect(() => {
    if (!analysisReady) return;
    let active = true;
    void getRejectionImprovements(application.id)
      .then((tasks) => {
        if (active) setImprovementTasks(tasks);
      })
      .catch((loadError: unknown) => {
        if (active) setImprovementError(improvementErrorMessage(loadError));
      });
    return () => {
      active = false;
    };
  }, [analysisReady, application.id]);

  useEffect(() => {
    if (!improvementTasks.some((task) => task.status === "GENERATING")) return;
    const timer = window.setInterval(() => {
      void getRejectionImprovements(application.id)
        .then(setImprovementTasks)
        .catch((loadError: unknown) =>
          setImprovementError(improvementErrorMessage(loadError)),
        );
    }, 2000);
    return () => window.clearInterval(timer);
  }, [application.id, improvementTasks]);

  const refreshImprovementTasks = async () => {
    const tasks = await getRejectionImprovements(application.id);
    setImprovementTasks(tasks);
  };

  const generateSelectedImprovements = async () => {
    if (improvementOperationInFlight.current || selectedTypes.size === 0) return;
    improvementOperationInFlight.current = true;
    setImprovementBusy(true);
    setImprovementError("");
    setImprovementNotice("");
    try {
      for (const { type } of improvementOptions) {
        if (!selectedTypes.has(type)) continue;
        const version = await generateRejectionImprovement(
          application.id,
          type,
        );
        setSelectedVersions((current) => ({
          ...current,
          [type]: version.version,
        }));
        setEditedContent((current) => ({
          ...current,
          [type]: version.editedContent ?? version.content,
        }));
        setSelectedTypes((current) => {
          const next = new Set(current);
          next.delete(type);
          return next;
        });
      }
      await refreshImprovementTasks();
      setImprovementNotice(
        tx(
          "Your selected previews are ready. Review and edit them before approving.",
          "Bản xem trước đã sẵn sàng. Hãy xem và chỉnh sửa trước khi phê duyệt.",
        ),
      );
    } catch (generationError) {
      const generationMessage = improvementErrorMessage(generationError);
      setImprovementError(generationMessage);
      try {
        await refreshImprovementTasks();
      } catch (refreshError) {
        const messages = new Set([
          generationMessage,
          improvementErrorMessage(refreshError),
        ]);
        setImprovementError([...messages].join(" "));
      }
    } finally {
      improvementOperationInFlight.current = false;
      setImprovementBusy(false);
    }
  };

  const saveImprovementDraft = async (
    type: RejectionImprovementType,
    version: RejectionImprovementVersion,
  ) => {
    if (improvementOperationInFlight.current) return;
    improvementOperationInFlight.current = true;
    const content =
      editedContent[type] ?? version.editedContent ?? version.content;
    setImprovementBusy(true);
    setImprovementError("");
    setImprovementNotice("");
    try {
      const saved = await updateRejectionImprovementDraft(
        application.id,
        type,
        version.version,
        content,
      );
      setEditedContent((current) => ({
        ...current,
        [type]: saved.editedContent ?? saved.content,
      }));
      await refreshImprovementTasks();
      setImprovementNotice(
        tx("Draft changes saved.", "Đã lưu các chỉnh sửa bản nháp."),
      );
    } catch (saveError) {
      setImprovementError(improvementErrorMessage(saveError));
    } finally {
      improvementOperationInFlight.current = false;
      setImprovementBusy(false);
    }
  };

  const approveImprovement = async (
    type: RejectionImprovementType,
    version: RejectionImprovementVersion,
  ) => {
    if (improvementOperationInFlight.current) return;
    improvementOperationInFlight.current = true;
    setImprovementBusy(true);
    setImprovementError("");
    setImprovementNotice("");
    try {
      const content =
        editedContent[type] ?? version.editedContent ?? version.content;
      await updateRejectionImprovementDraft(
        application.id,
        type,
        version.version,
        content,
      );
      await approveRejectionImprovement(application.id, type, version.version);
      await refreshImprovementTasks();
      setImprovementNotice(
        tx(
          "You approved this version. The original CV and application were not changed.",
          "Bạn đã phê duyệt phiên bản này. CV gốc và đơn ứng tuyển không bị thay đổi.",
        ),
      );
    } catch (approveError) {
      setImprovementError(improvementErrorMessage(approveError));
    } finally {
      improvementOperationInFlight.current = false;
      setImprovementBusy(false);
    }
  };

  const completeImprovement = async (
    type: RejectionImprovementType,
    version: number,
  ) => {
    if (improvementOperationInFlight.current) return;
    improvementOperationInFlight.current = true;
    setImprovementBusy(true);
    setImprovementError("");
    setImprovementNotice("");
    try {
      await completeRejectionImprovement(application.id, type, version);
      await refreshImprovementTasks();
      setImprovementNotice(
        tx("Improvement task marked complete.", "Đã đánh dấu hoàn thành."),
      );
    } catch (completeError) {
      setImprovementError(improvementErrorMessage(completeError));
    } finally {
      improvementOperationInFlight.current = false;
      setImprovementBusy(false);
    }
  };

  const request = async () => {
    if (analysisRequestInFlight.current) return;
    analysisRequestInFlight.current = true;
    setBusy(true);
    setError("");
    try {
      setAnalysis(await startRejectionAnalysis(application.id, consent, "en"));
    } catch (nextError) {
      setError(rejectionAnalysisErrorMessage(nextError));
    } finally {
      analysisRequestInFlight.current = false;
      setBusy(false);
    }
  };

  const history = chronologicalStatusHistory(application);
  const feedback = history.find(
    (entry) => entry.toStatus === "REJECTED" || entry.toStatus === "DECLINED",
  )?.reason;

  return (
    <section className="rounded-2xl border border-violet-100 bg-violet-50/50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="cm-icon-badge cm-icon-badge--violet size-10 shrink-0">
          <Sparkle size={19} weight="duotone" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-950">
            {tx(
              "AI rejection improvement assistant",
              "Trợ lý AI cải thiện sau từ chối",
            )}
          </p>
          {feedback && (
            <p className="mt-2 text-sm leading-6 text-slate-600">
              <span className="font-bold text-slate-800">
                {tx("Employer feedback:", "Phản hồi nhà tuyển dụng:")}
              </span>{" "}
              {feedback}
            </p>
          )}
        </div>
      </div>

      {!analysis?.result && (
        <div className="mt-4">
          {analysis?.status === "QUEUED" ||
          analysis?.status === "PROCESSING" ? (
            <p
              role="status"
              className="rounded-xl bg-white px-3 py-3 text-sm font-semibold text-violet-800"
            >
              {tx(
                "Analyzing the CV submitted for this application…",
                "Đang phân tích CV đã nộp cho đơn này…",
              )}
            </p>
          ) : (
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 size-4 accent-violet-700"
              />
              {tx(
                "Allow this rejection analysis to use an external AI provider if configured.",
                "Cho phép phân tích từ chối này sử dụng nhà cung cấp AI bên ngoài nếu được cấu hình.",
              )}
            </label>
          )}
          {analysis?.status !== "QUEUED" &&
            analysis?.status !== "PROCESSING" && (
              <Button
                size="sm"
                className="mt-3"
                disabled={busy}
                onClick={() => void request()}
              >
                <Sparkle size={15} weight="duotone" aria-hidden="true" />
                {busy
                  ? tx("Requesting…", "Đang yêu cầu…")
                  : tx("Analyze my submitted CV", "Phân tích CV tôi đã nộp")}
              </Button>
            )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}
      {analysis?.status === "FAILED" && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-rose-100 px-3 py-2 text-sm text-rose-800"
        >
          {tx(
            rejectionAnalysisErrorMessage(
              analysis.errorCode ?? "ANALYSIS_FAILED",
            ),
            "Phân tích AI không thể hoàn tất. Bạn có thể thử lại.",
          )}
        </p>
      )}

      {analysis?.result && (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-slate-700">
            {analysis.result.summary}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-white p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                {tx("Matched skills", "Kỹ năng phù hợp")}
              </p>
              <p className="mt-2 text-sm text-slate-700">
                {analysis.result.matchedSkills.join(", ") ||
                  tx("None identified", "Chưa nhận diện")}
              </p>
            </div>
            <div className="rounded-xl bg-white p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-rose-700">
                {tx("Missing skills", "Kỹ năng còn thiếu")}
              </p>
              <p className="mt-2 text-sm text-slate-700">
                {analysis.result.missingSkills.join(", ") ||
                  tx("None identified", "Chưa nhận diện")}
              </p>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              {tx("Improvement plan", "Kế hoạch cải thiện")}
            </p>
            <ul className="mt-2 space-y-2">
              {analysis.result.actionPlan.map((action, index) => (
                <li
                  key={`${index}-${action}`}
                  className="rounded-xl bg-white px-3 py-2 text-sm text-slate-700"
                >
                  {action}
                </li>
              ))}
            </ul>
            <fieldset className="mt-3">
              <legend className="text-xs font-bold text-slate-800">
                {tx(
                  "Choose which improvements to prepare",
                  "Chọn nội dung cải thiện cần chuẩn bị",
                )}
              </legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {improvementOptions.map((option) => (
                  <label
                    key={option.type}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-violet-100 bg-white px-3 py-3 text-sm text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTypes.has(option.type)}
                      disabled={improvementBusy}
                      onChange={(event) => {
                        setSelectedTypes((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(option.type);
                          else next.delete(option.type);
                          return next;
                        });
                      }}
                      className="mt-0.5 size-4 accent-violet-700"
                    />
                    <span>
                      <span className="block font-bold text-slate-900">
                        {tx(option.titleEn, option.titleVi)}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-600">
                        {tx(option.suggestionEn, option.suggestionVi)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="space-y-3 rounded-xl border border-violet-100 bg-white/70 p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {tx(
                    "Create personalized draft previews",
                    "Tạo bản xem trước được cá nhân hóa",
                  )}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {tx(
                    "Only selected improvement suggestions are generated. Review and approve each version before using it.",
                    "Chỉ những đề xuất cải thiện đã chọn mới được tạo. Hãy xem và phê duyệt từng phiên bản trước khi sử dụng.",
                  )}
                </p>
              </div>
              <Button
                size="sm"
                disabled={improvementBusy || selectedTypes.size === 0}
                onClick={() => void generateSelectedImprovements()}
              >
                {improvementBusy
                  ? tx("Working…", "Đang xử lý…")
                  : tx(
                      "Generate selected previews",
                      "Tạo bản xem trước đã chọn",
                    )}
              </Button>
            </div>
            {improvementError && (
              <p
                role="alert"
                className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800"
              >
                {improvementError}
              </p>
            )}
            {improvementNotice && (
              <p
                role="status"
                className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
              >
                {improvementNotice}
              </p>
            )}
            <div className="grid gap-3">
              {improvementOptions.map((option) => {
                const task = improvementTasks.find(
                  (item) => item.type === option.type,
                );
                return (
                  <ImprovementTaskCard
                    key={option.type}
                    type={option.type}
                    title={tx(option.titleEn, option.titleVi)}
                    submittedCvSnapshot={analysis.submittedCvSnapshot}
                    task={task}
                    selectedVersion={selectedVersions[option.type]}
                    content={editedContent[option.type]}
                    busy={improvementBusy}
                    tx={tx}
                    onVersionChange={(nextVersion) => {
                      setSelectedVersions((current) => ({
                        ...current,
                        [option.type]: nextVersion.version,
                      }));
                      setEditedContent((current) => ({
                        ...current,
                        [option.type]:
                          nextVersion.editedContent ?? nextVersion.content,
                      }));
                    }}
                    onContentChange={(content) =>
                      setEditedContent((current) => ({
                        ...current,
                        [option.type]: content,
                      }))
                    }
                    onSave={(targetVersion) =>
                      void saveImprovementDraft(option.type, targetVersion)
                    }
                    onApprove={(targetVersion) =>
                      void approveImprovement(option.type, targetVersion)
                    }
                    onComplete={(versionNumber) =>
                      void completeImprovement(option.type, versionNumber)
                    }
                    onCopy={(content) => {
                      if (!navigator.clipboard?.writeText) {
                        setImprovementError(
                          tx(
                            "Clipboard access is unavailable in this browser.",
                            "Trình duyệt không hỗ trợ sao chép vào bộ nhớ tạm.",
                          ),
                        );
                        return;
                      }
                      void navigator.clipboard
                        .writeText(improvementContentText(option.type, content))
                        .then(() =>
                          setImprovementNotice(
                            tx("Preview copied.", "Đã sao chép bản xem trước."),
                          ),
                        )
                        .catch((copyError: unknown) =>
                          setImprovementError(
                            improvementErrorMessage(copyError),
                          ),
                        );
                    }}
                  />
                );
              })}
            </div>
            <p className="text-xs leading-5 text-slate-500">
              {tx(
                "AI suggestions are editable and advisory. Approved drafts are stored separately and never change your submitted CV, profile, or application.",
                "Gợi ý AI có thể chỉnh sửa và chỉ mang tính tham khảo. Bản đã phê duyệt được lưu riêng, không thay đổi CV đã nộp, hồ sơ hoặc đơn ứng tuyển.",
              )}
            </p>
          </div>
          <p className="text-xs leading-5 text-slate-500">
            {tx(
              "Advisory only — you decide which suggestions to use.",
              "Chỉ mang tính tư vấn — bạn quyết định sử dụng gợi ý nào.",
            )}
          </p>
        </div>
      )}
    </section>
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
            <CalendarDots
              size={16}
              weight="duotone"
              className="text-sky-600"
              aria-hidden="true"
            />
            {ui("Applied")} {formatDate(application.submittedAt)}
          </p>
          <p className="flex items-center gap-2 sm:justify-end">
            <ArrowsClockwise
              size={16}
              weight="duotone"
              className="text-indigo-600"
              aria-hidden="true"
            />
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

        {declinedStatuses.has(application.status) && (
          <RejectionAssistant application={application} />
        )}

        <div>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`application-history-${application.id}`}
            onClick={onToggle}
            className="flex min-h-11 w-full items-center justify-between rounded-xl px-1 text-left text-sm font-bold text-slate-900 outline-none hover:text-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span className="flex items-center gap-2">
              <Clock
                size={17}
                weight="duotone"
                className="text-indigo-500"
                aria-hidden="true"
              />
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
  const { applications, loadState, loadError, refreshApplications } =
    useStudentApplications();
  const [filter, setFilter] = useState<ApplicationFilter>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<KanbanViewMode>("list");
  const [expandedApplicationId, setExpandedApplicationId] = useState<
    string | null
  >(null);

  const statusFilteredApplications = applications.filter((application) => {
    if (filter === "pending") return pendingStatuses.has(application.status);
    if (filter === "completed")
      return completedStatuses.has(application.status);
    if (filter === "declined") return declinedStatuses.has(application.status);
    if (filter === "interviews")
      return application.interviews?.some(
        (interview) =>
          interview.status === "PROPOSED" || interview.status === "ACCEPTED",
      );
    return true;
  });
  const filteredApplications = filterAndSortStudentApplications(
    statusFilteredApplications,
    query,
  );
  const applicationsByLane = groupByApplicationLane(filteredApplications);

  const filterOptions: Array<{
    value: ApplicationFilter;
    label: string;
  }> = [
    { value: "all", label: tx("All applications", "Tất cả đơn") },
    { value: "pending", label: tx("In progress", "Đang xử lý") },
    { value: "interviews", label: tx("Interviews", "Phỏng vấn") },
    { value: "completed", label: tx("Completed", "Hoàn tất") },
    { value: "declined", label: tx("Declined", "Đã từ chối") },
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
            icon={
              <ArrowsClockwise size={15} weight="bold" aria-hidden="true" />
            }
          >
            {tx("Refresh", "Làm mới")}
          </Button>
        )}
      </header>

      {loadState === "loading" && (
        <Card padding="lg">
          <div
            role="status"
            className="flex items-center gap-3 text-[var(--cm-muted)]"
          >
            <ArrowsClockwise
              size={18}
              weight="bold"
              aria-hidden="true"
              className="animate-spin text-[var(--cm-teal)]"
            />
            <span className="font-semibold">
              {tx(
                "Loading your applications…",
                "Đang tải đơn ứng tuyển của bạn…",
              )}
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
              icon={
                <ArrowsClockwise size={15} weight="bold" aria-hidden="true" />
              }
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
                {ui(
                  "Your submitted applications will appear here with their latest status and interview invitations.",
                )}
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
              <div className="space-y-3">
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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="relative block min-w-0 flex-1">
                    <span className="sr-only">{ui("Search applications")}</span>
                    <MagnifyingGlass
                      aria-hidden="true"
                      weight="duotone"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      size={17}
                    />
                    <input
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                      type="search"
                      maxLength={100}
                      onChange={(event) =>
                        setQuery(event.target.value.slice(0, 100))
                      }
                      placeholder={ui("Search by job, company, or location")}
                      value={query}
                    />
                  </label>
                  <KanbanViewToggle
                    value={view}
                    onChange={setView}
                    groupLabel={ui("Application view")}
                    listLabel={ui("List view")}
                    kanbanLabel={ui("Kanban view")}
                  />
                </div>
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
                    {ui(
                      "Try another filter to view your application activity.",
                    )}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-4"
                    onClick={() => {
                      setFilter("all");
                      setQuery("");
                    }}
                  >
                    {ui("Clear filters")}
                  </Button>
                </Card>
              ) : view === "list" ? (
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
              ) : (
                <KanbanBoard label={ui("Applications grouped by status")}>
                  {APPLICATION_LANES.map((lane) => {
                    const laneApplications = applicationsByLane[lane.id];
                    return (
                      <KanbanColumn
                        key={lane.id}
                        title={tx(lane.label, lane.labelVi)}
                        count={laneApplications.length}
                      >
                        {laneApplications.length > 0 ? (
                          laneApplications.map((application) => (
                            <KanbanCard key={application.id}>
                              <ApplicationCard
                                application={application}
                                expanded={
                                  expandedApplicationId === application.id
                                }
                                onToggle={() =>
                                  setExpandedApplicationId((current) =>
                                    current === application.id
                                      ? null
                                      : application.id,
                                  )
                                }
                              />
                            </KanbanCard>
                          ))
                        ) : (
                          <p className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm text-slate-500">
                            {ui("No applications in this stage")}
                          </p>
                        )}
                      </KanbanColumn>
                    );
                  })}
                </KanbanBoard>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
