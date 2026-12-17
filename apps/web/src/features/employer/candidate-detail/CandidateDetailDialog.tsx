import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useRef, useState } from "react";
import {
  BriefcaseBusiness,
  BookmarkPlus,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { downloadApplicationCv } from "../recruitmentApi";
import { ApplicationHistoryTimeline } from "./ApplicationHistoryTimeline";
import { getAuthorizedCvHref } from "./candidateDetailView";
import { MatchExplanationCard } from "./MatchExplanationCard";
import { ShortlistActionGate } from "./shortlistActionGate";
import { getCandidateActionNoteLimit, getCandidateWorkflowActions } from "./candidateWorkflowActions";
import type {
  CandidateDetailRecord,
  CandidateWorkflowAction,
  CandidateWorkflowActionResult,
  ShortlistMutationResult,
} from "./types";

type CandidateDetailDialogProps = {
  candidate: CandidateDetailRecord;
  onClose: () => void;
  shortlistEnabled?: boolean;
  onShortlistChange?: (
    applicationId: string,
    shortlisted: boolean,
  ) => Promise<ShortlistMutationResult>;
  onWorkflowAction?: (
    applicationId: string,
    currentStatus: string,
    action: CandidateWorkflowAction,
    note: string,
  ) => Promise<CandidateWorkflowActionResult>;
  initialAction?: CandidateWorkflowAction | null;
};

function CandidateDetailDialog({
  candidate,
  onClose,
  shortlistEnabled = false,
  onShortlistChange,
  onWorkflowAction,
  initialAction = null,
}: CandidateDetailDialogProps) {
  const ui = useUiCopy();
  const [shortlisted, setShortlisted] = useState(
    candidate.shortlist.shortlisted,
  );
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shortlistMessage, setShortlistMessage] = useState("");
  const [currentStatus, setCurrentStatus] = useState(candidate.applicationStatus ?? "");
  const [pendingAction, setPendingAction] = useState<CandidateWorkflowAction | null>(() =>
    initialAction && getCandidateWorkflowActions(candidate.applicationStatus).includes(initialAction)
      ? initialAction
      : null,
  );
  const [actionNote, setActionNote] = useState("");
  const [actionSaving, setActionSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [cvBusy, setCvBusy] = useState(false);
  const [cvError, setCvError] = useState("");
  const gate = useRef(new ShortlistActionGate());
  const cvHref = getAuthorizedCvHref(
    candidate.cv?.authorizedUrl ?? null,
    window.location.origin,
  );

  const handleCvAccess = async (mode: "download" | "preview") => {
    const appId = candidate.cv?.downloadableApplicationId;
    if (!appId || cvBusy) return;
    setCvBusy(true);
    setCvError("");
    try {
      const blob = await downloadApplicationCv(appId);
      const url = URL.createObjectURL(blob);
      if (mode === "preview") {
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = candidate.cv?.fileName || "candidate-cv.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5_000);
      }
    } catch (error) {
      setCvError(
        error instanceof Error ? error.message : "Could not load the attached CV.",
      );
    } finally {
      setCvBusy(false);
    }
  };

  const submitWorkflowAction = async () => {
    if (!pendingAction || !onWorkflowAction || actionSaving) return;
    setActionSaving(true);
    setActionMessage("");
    try {
      const result = await onWorkflowAction(
        candidate.applicationId,
        currentStatus,
        pendingAction,
        actionNote,
      );
      if (!result.ok) {
        setActionMessage(result.message);
        return;
      }
      setCurrentStatus(result.status);
      setPendingAction(null);
      setActionNote("");
      setActionMessage(
        result.refreshWarning ??
          `Application updated to ${result.status.replaceAll("_", " ")}.`,
      );
    } catch {
      setActionMessage("The status update could not be confirmed. Reload before retrying.");
    } finally {
      setActionSaving(false);
    }
  };

  const confirmShortlistChange = async () => {
    if (!onShortlistChange || saving) return;
    setSaving(true);
    setShortlistMessage("");
    try {
      const nextValue = !shortlisted;
      const result = await gate.current.run(candidate.applicationId, () =>
        onShortlistChange(candidate.applicationId, nextValue),
      );
      if (!result) return;
      if (!result.ok) {
        setShortlistMessage(result.message);
        return;
      }
      setShortlisted(result.shortlisted);
      if (result.shortlisted) setCurrentStatus("SHORTLISTED");
      setConfirming(false);
      setShortlistMessage(
        result.persisted
          ? "Shortlist updated."
          : "Preview updated in memory only; this change is not saved to the server.",
      );
    } catch {
      setShortlistMessage(
        "The shortlist outcome could not be confirmed. Reload before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      aria-labelledby="candidate-detail-heading"
      aria-modal="true"
      className="max-h-[92vh] w-[calc(100%-1rem)] max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 p-0 shadow-2xl sm:w-full"
      onClose={onClose}
      role="dialog"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-indigo-100 bg-gradient-to-r from-emerald-50/85 via-white to-indigo-50/85 p-5 sm:p-7">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-600 text-base font-extrabold text-white shadow-sm"
          >
            {candidate.profile.displayName
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase() || "C"}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">
              {ui("Candidate profile")}
            </p>
            <h2
              className="mt-0.5 break-words text-xl font-extrabold text-slate-950"
              id="candidate-detail-heading"
            >
              {candidate.profile.displayName}
            </h2>
            <p className="mt-0.5 break-all text-sm text-slate-600">
              {candidate.profile.email}
            </p>
          </div>
        </div>
        <Button
          aria-label={ui("Close candidate details")}
          className="shrink-0"
          onClick={onClose}
          variant="ghost"
          icon={<X size={18} />}
        />
      </header>
      <div className="grid gap-4 p-4 sm:p-7 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <h3 className="font-semibold">{ui("Application")}</h3>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-slate-500">{ui("Job")}</dt>
                <dd className="mt-1 break-words font-medium text-slate-900">
                  {candidate.jobTitle || ui("Job title unavailable")}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">{ui("Status")}</dt>
                <dd className="mt-1">
                  <StatusBadge>{currentStatus?.replaceAll("_", " ") ?? ui("Unknown")}</StatusBadge>
                </dd>
              </div>
              {candidate.submittedAt && Number.isFinite(Date.parse(candidate.submittedAt)) ? (
                <div>
                  <dt className="text-slate-500">{ui("Submitted")}</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {new Date(candidate.submittedAt).toLocaleDateString()}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Card>
          <MatchExplanationCard match={candidate.match} />
          <ApplicationHistoryTimeline entries={candidate.history} />
          <Card>
            <h3 className="font-semibold">{ui("Career profile")}</h3>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              {candidate.profile.summary ?? ui("Profile summary is not available.")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {candidate.profile.skills.length ? (
                candidate.profile.skills.map((skill) => (
                  <span
                    className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900"
                    key={skill}
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <p className="text-sm text-slate-500">{ui("No skills provided.")}</p>
              )}
            </div>
            {candidate.profile.location ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                <MapPin aria-hidden="true" size={16} />
                {candidate.profile.location}
              </p>
            ) : null}
          </Card>
          <Card>
            <h3 className="font-semibold">{ui("Shortlist")}</h3>
            {shortlistEnabled && onShortlistChange ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-slate-700">
                  {ui("Current shortlist status:")}{" "}
                  {shortlisted ? ui("Shortlisted") : ui("Not shortlisted")}
                </p>
                {confirming ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                    <p className="text-sm text-amber-950">
                      {shortlisted
                        ? ui("Remove this application from the shortlist?")
                        : ui("Shortlist this candidate after reviewing the profile and match evidence?")}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        disabled={saving}
                        onClick={() => void confirmShortlistChange()}
                      >
                        {saving ? ui("Updating…") : ui("Confirm")}
                      </Button>
                      <Button
                        disabled={saving}
                        onClick={() => setConfirming(false)}
                        variant="secondary"
                      >
                        {ui("Cancel")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    aria-label={
                      shortlisted
                        ? ui("Remove from shortlist")
                        : ui("Add to shortlist")
                    }
                    disabled={saving}
                    onClick={() => setConfirming(true)}
                    variant={shortlisted ? "secondary" : "primary"}
                    icon={<BookmarkPlus aria-hidden="true" size={17} />}
                  >
                    {shortlisted ? ui("Remove from shortlist") : ui("Add to shortlist")}
                  </Button>
                )}
                <p
                  aria-live="polite"
                  className="text-xs leading-5 text-slate-600"
                  role="status"
                >
                  {shortlistMessage ||
                    ui("This action saves a human shortlist decision to the server.")}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                {ui("This application cannot be shortlisted in its current state. Submitted and Reviewing applications are eligible.")}
              </p>
            )}
          </Card>
          <Card>
            <h3 className="font-semibold">{ui("Application actions")}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {ui("Available actions follow the current application status and are confirmed by the recruitment API.")}
            </p>
            {pendingAction ? (
              <div className="mt-3 space-y-3 rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-900">
                  {ui("Confirm")} {pendingAction.replaceAll("_", " ")} {ui("for this application?")}
                </p>
                <label className="block text-sm font-medium text-slate-700">
                  {ui("Optional note")}
                  <textarea
                    className="mt-1 min-h-20 w-full rounded-xl border border-slate-300 p-3 focus-visible:outline-2 focus-visible:outline-emerald-700"
                    maxLength={getCandidateActionNoteLimit(pendingAction)}
                    onChange={(event) => setActionNote(event.target.value)}
                    value={actionNote}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={actionSaving} onClick={() => void submitWorkflowAction()}>
                    {actionSaving ? ui("Saving…") : ui("Confirm action")}
                  </Button>
                  <Button disabled={actionSaving} onClick={() => { setPendingAction(null); setActionNote(""); }} variant="secondary">
                    {ui("Cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {getCandidateWorkflowActions(currentStatus)
                  .filter((action) => action !== "shortlist")
                  .map((action) => (
                    <Button
                      disabled={!onWorkflowAction || actionSaving}
                      key={action}
                      onClick={() => { setPendingAction(action); setActionNote(""); setActionMessage(""); }}
                      variant={action === "reject" ? "secondary" : "primary"}
                    >
                      {action === "review" ? ui("Start review") : action === "accept" ? ui("Accept candidate") : ui("Reject application")}
                    </Button>
                  ))}
                {getCandidateWorkflowActions(currentStatus).filter((action) => action !== "shortlist").length === 0 ? (
                  <p className="text-sm text-slate-600">{ui("No further status actions are available for this application.")}</p>
                ) : null}
              </div>
            )}
            <p aria-live="polite" className="mt-3 text-sm text-slate-700" role="status">{ui(actionMessage)}</p>
          </Card>
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <BriefcaseBusiness aria-hidden="true" size={17} />
              {ui("Experience")}
            </h3>
            {candidate.profile.experience.length ? (
              <ul className="mt-4 space-y-4">
                {candidate.profile.experience.map((item, index) => (
                  <li
                    className="border-l-2 border-emerald-200 pl-4"
                    key={`${item.employer}-${index}`}
                  >
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-slate-600">
                      {item.employer} · {item.period}
                    </p>
                    <p className="mt-1 text-sm leading-5 text-slate-600">
                      {item.summary}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                {ui("Experience is not available.")}
              </p>
            )}
          </Card>
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <GraduationCap aria-hidden="true" size={18} />
              {ui("Education")}
            </h3>
            {candidate.profile.education.length ? (
              <ul className="mt-4 space-y-3">
                {candidate.profile.education.map((item, index) => (
                  <li key={`${item.institution}-${index}`}>
                    <p className="font-medium">{item.qualification}</p>
                    <p className="text-sm text-slate-600">
                      {item.institution} · {item.period}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                {ui("Education is not available.")}
              </p>
            )}
          </Card>
        </div>
        <aside className="min-w-0 space-y-4">
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <FileText aria-hidden="true" size={18} />
              CV
            </h3>
            {candidate.cv ? (
              <>
                <p className="mt-3 break-all text-sm font-medium text-slate-900">
                  {candidate.cv.fileName}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {candidate.cv.contentType === "application/pdf"
                    ? "PDF"
                    : candidate.cv.contentType?.includes("wordprocessingml")
                      ? "DOCX"
                      : (candidate.cv.contentType ?? ui("File type unavailable"))}
                  {candidate.cv.sizeBytes
                    ? ` · ${candidate.cv.sizeBytes >= 1024 * 1024 ? `${(candidate.cv.sizeBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(candidate.cv.sizeBytes / 1024))} KB`}`
                    : ""}
                  {candidate.cv.uploadedAt
                    ? ui(" · Uploaded {0}", new Date(candidate.cv.uploadedAt).toLocaleDateString())
                    : ""}
                </p>
                {candidate.cv.downloadableApplicationId ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {candidate.cv.contentType === "application/pdf" && (
                      <Button
                        size="sm"
                        disabled={cvBusy}
                        onClick={() => void handleCvAccess("preview")}
                      >
                        <ExternalLink size={14} aria-hidden="true" />
                        {cvBusy ? ui("Opening…") : ui("Preview PDF")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={candidate.cv.contentType === "application/pdf" ? "secondary" : "primary"}
                      disabled={cvBusy}
                      onClick={() => void handleCvAccess("download")}
                    >
                      <Download size={14} aria-hidden="true" />
                      {cvBusy ? ui("Loading…") : ui("Download CV")}
                    </Button>
                  </div>
                ) : cvHref ? (
                  <a
                    className="mt-4 inline-flex min-h-11 items-center rounded-lg font-medium text-emerald-800 underline focus-visible:outline-2 focus-visible:outline-emerald-700"
                    href={cvHref}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {ui("Open authorized CV")}
                  </a>
                ) : (
                  <p className="mt-3 text-xs leading-5 text-slate-600">
                    {ui("CV preview/download is unavailable because this data source has not provided an authorized URL.")}
                  </p>
                )}
                {cvError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                    {ui(cvError)}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                {ui("No CV was attached to this application.")}
              </p>
            )}
          </Card>
          {candidate.coverLetter && (
            <Card>
              <h3 className="font-semibold">{ui("Cover letter")}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                {candidate.coverLetter}
              </p>
            </Card>
          )}
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            {candidate.source === "backend" ? <>{ui("Authorized application data. Match evidence supports human review; no hiring decision is made automatically. Only CVs explicitly attached by the applicant are shared here.")}</> : <><strong>{ui("Development preview.")}</strong> {ui("This profile and CV metadata are synthetic fixtures and do not represent a real applicant.")}</>}
          </p>
        </aside>
      </div>
      <footer className="flex justify-end border-t border-slate-200 bg-white p-4 sm:px-7">
        <Button onClick={onClose} variant="secondary">
          {ui("Close")}
        </Button>
      </footer>
    </Modal>
  );
}

export { CandidateDetailDialog };
