import { useUiCopy } from "../../../shared/i18n/uiCopy";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ArrowsClockwise, CalendarCheck, Warning } from "@phosphor-icons/react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { getApplicationIdFromSearch } from "../components/candidateWorkflowLinks";
import { BackendInterviewWorkspace } from "./interviewDataSource";
import type {
  CreateInterviewInvitationInput,
  InterviewDataState,
  InterviewInvitation,
  HumanHiringOutcome,
  PreviewMutationResult,
} from "./types";
import { SubmissionGate } from "./submissionGate";
import { validateInterviewInvitation } from "./validation";
import type { InvitationErrors } from "./validation";
import { getCandidateResponseView } from "./responseView";
import { validateOutcomeDraft } from "./outcomeValidation";
import { InterviewRequestSequence } from "./requestSequence";
import { formatInterviewSchedule, toScheduleIsoValue } from "./interviewView";

const backendWorkspace = new BackendInterviewWorkspace();
const workspacePromise = Promise.resolve({source:backendWorkspace,mutation:backendWorkspace,outcomeMutation:backendWorkspace});

function InterviewWorkspacePage() {
  const ui = useUiCopy();
  const submitGate = useRef(new SubmissionGate());
  const requestSequence = useRef(new InterviewRequestSequence());
  const mounted = useRef(false);
  const [state, setState] = useState<InterviewDataState>({status:"loading"});
  const [applicationOptions,setApplicationOptions]=useState<Pick<InterviewInvitation,"applicationId"|"candidateName"|"jobTitle">[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async (): Promise<{
    requestId: number;
    state: InterviewDataState;
  }> => {
    const requestId = requestSequence.current.begin();
    try {
      const workspace = await workspacePromise;
      const data = await workspace.source.list();


      return {
        requestId,
        state: data.length ? { status: "success", data } : { status: "empty" },
      };
    } catch(error) {
      return {
        requestId,
        state: {
          status: "error",
          message: error instanceof Error ? error.message : "Interview data could not be loaded.",
        },
      };
    }
  }, []);

  useEffect(() => {
    const sequence = requestSequence.current;
    mounted.current = true;
    void load().then((result) => {
      if (sequence.isCurrent(result.requestId)) {
        setState(result.state);
        setApplicationOptions(backendWorkspace.applications.filter(app=>["SHORTLISTED","INTERVIEW"].includes(app.status)).map(app=>({applicationId:app.id,candidateName:app.student.fullName,jobTitle:app.job.title})));
      }
    });
    return () => {
      mounted.current = false;
      sequence.invalidate();
    };
  }, [load]);

  const createInvitation = async (input: CreateInterviewInvitationInput) => {
    const result = await submitGate.current.run(async () => {
      setSaving(true);
      setMessage("");
      try {
        const workspace = await workspacePromise;
        const mutation: PreviewMutationResult<InterviewInvitation> =
          await workspace.mutation.create(input);
        if (!mutation.ok) {
          if (mounted.current) setMessage(mutation.message);
          return false;
        }
        if (mounted.current) {
          setState((current) => ({
            status: "success",
            data: [
              mutation.value,
              ...(current.status === "success" ? current.data : []),
            ],
          }));
          setMessage(
            "Interview invitation saved. The candidate can respond through their account.",
          );
        }
        return true;
      } catch {
        if (mounted.current)
          setMessage("The invitation outcome could not be confirmed. Reload before retrying.");
        return false;
      } finally {
        if (mounted.current) setSaving(false);
      }
    });
    return result === true;
  };

  const recordOutcome = async (
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>> => {
    try {
      const workspace = await workspacePromise;
      const result = await workspace.outcomeMutation.record(
        interviewId,
        outcome,
      );
      if (result.ok && mounted.current) {
        setState((current) =>
          current.status === "success"
            ? {
                status: "success",
                data: current.data.map((item) =>
                  item.id === interviewId
                    ? {
                        ...item,
                        outcome: result.value,
                        source: "backend",
                      }
                    : item,
                ),
              }
            : current,
        );
      }
      if(result.ok){const refreshed=await load();if(requestSequence.current.isCurrent(refreshed.requestId)) {
        setState(refreshed.state);
        setApplicationOptions(backendWorkspace.applications.filter(app=>["SHORTLISTED","INTERVIEW"].includes(app.status)).map(app=>({applicationId:app.id,candidateName:app.student.fullName,jobTitle:app.job.title})));
      }}
      return result;
    } catch {
      return {
        ok: false,
        message: "The outcome could not be confirmed. Reload before retrying.",
      };
    }
  };

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Interview management"
        eyebrowIcon={<CalendarCheck size={13} weight="duotone" aria-hidden="true" />}
        tone="teal"
        title={ui("Interview scheduling")}
        description={ui("Schedule interviews, inspect candidate responses and record a human hiring decision.")}
      />
      {state.status === "loading" ? (
        <Card role="status">{ui("Loading interview invitations…")}</Card>
      ) : null}
      {state.status === "unavailable" ? (
        <Card role="status">{state.message}</Card>
      ) : null}
      {state.status === "error" ? (
        <Card className="space-y-3" role="alert">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <Warning aria-hidden="true" size={18} weight="duotone" />
            {state.message}
          </p>
          <Button
            onClick={() => {
              setState({ status: "loading" });
              void load().then((result) => {
                if (requestSequence.current.isCurrent(result.requestId)) {
                  setState(result.state);
                }
              });
            }}
            variant="secondary"
            icon={<ArrowsClockwise aria-hidden="true" size={16} weight="bold" />}
          >
            {ui("Retry")}
          </Button>
        </Card>
      ) : null}
      {state.status === "empty" ? (
        <Card>{ui("No interview invitations are available.")}</Card>
      ) : null}
      {state.status === "success" ? (
        <>
          <section
            aria-labelledby="interview-list-heading"
            className="space-y-3"
          >
            <h2 className="text-lg font-semibold" id="interview-list-heading">
              {ui("Interview invitations")}
            </h2>
            {state.data.map((item) => (
              <div className="space-y-3" key={item.id}>
                <InterviewInvitationCard item={item} />
                <HiringOutcomePanel item={item} onRecord={recordOutcome} />
              </div>
            ))}
          </section>
        </>
      ) : null}
      {state.status === "success" || state.status === "empty" ? <InterviewInvitationForm invitations={applicationOptions} initialApplicationId={getApplicationIdFromSearch(window.location.search)} onSubmit={createInvitation} saving={saving} /> : null}
      {message ? (
        <p aria-live="polite" className="text-sm text-slate-700" role="status">
          {message}
        </p>
      ) : null}
    </WorkspaceLayout>
  );
}

function InterviewInvitationCard({ item }: { item: InterviewInvitation }) {
  const ui = useUiCopy();
  const response = getCandidateResponseView(item.response);
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{item.candidateName}</h3>
          <p className="text-sm text-slate-600">{item.jobTitle}</p>
        </div>
        <StatusBadge
          tone={
            item.status === "ACCEPTED"
              ? "success"
              : item.status === "DECLINED"
                ? "danger"
                : "info"
          }
        >
          {item.status}
        </StatusBadge>
      </div>
      <p className="flex items-center gap-2 text-sm text-slate-700">
        <CalendarCheck aria-hidden="true" size={17} weight="duotone" className="text-teal-600" />
        {formatInterviewSchedule(item.scheduledAt)} · {item.durationMin} {ui("minutes")}
      </p>
      <div className="border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-700">
            {ui("Candidate response")}
          </span>
          <StatusBadge
            tone={
              response.state === "responded"
                ? response.label.startsWith("Accepted")
                  ? "success"
                  : "danger"
                : response.state === "pending"
                  ? "warning"
                  : "neutral"
            }
          >
            {ui(response.label)}
          </StatusBadge>
        </div>
        {response.respondedAt ? (
          <p className="mt-1 text-xs text-slate-600">
            {ui("Response time:")} {response.respondedAt}
          </p>
        ) : null}
        {response.declineReason ? (
          <p className="mt-1 text-sm text-slate-600">
            {ui("Reason supplied:")} {response.declineReason}
          </p>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">
        {item.source === "backend"
          ? ui("Backend record")
          : ui("Development preview fixture")}
      </p>
    </Card>
  );
}

function HiringOutcomePanel({
  item,
  onRecord,
}: {
  item: InterviewInvitation;
  onRecord: (
    interviewId: string,
    outcome: HumanHiringOutcome,
  ) => Promise<PreviewMutationResult<HumanHiringOutcome>>;
}) {
  const ui = useUiCopy();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [label, setLabel] = useState(item.outcome?.label ?? "");
  const [notes, setNotes] = useState(item.outcome?.notes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<
    import("./outcomeValidation").OutcomeErrors
  >({});
  const gate = useRef(new SubmissionGate());

  const save = async () => {
    const draft = { label, notes };
    const nextErrors = validateOutcomeDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const result = await gate.current.run(async () => {
      setSaving(true);
      setError("");
      try {
        const outcome: HumanHiringOutcome = {
          label: draft.label.trim(),
          notes: draft.notes.trim(),
          recordedAt: new Date().toISOString(),
          recordedBy: null,
        };
        const response = await onRecord(item.id, outcome);
        if (!response.ok) {
          setError(response.message);
          return false;
        }
        setLabel(response.value.label);
        setNotes(response.value.notes);
        setConfirming(false);
        setEditing(false);
        setError(
          response.persisted ? "Hiring outcome saved." : "Preview only; not saved.",
        );
        return true;
      } catch {
        setError(
          "The hiring outcome could not be confirmed. Reload before retrying.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    });
    if (result === null) return;
  };

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{ui("Human-entered hiring outcome")}</h3>
        {!item.outcome && ["SHORTLISTED","INTERVIEW"].includes(item.applicationStatus || "") && !editing ? (
          <Button onClick={() => setEditing(true)} variant="secondary">
            {item.outcome ? ui("Edit outcome") : ui("Record hiring outcome")}
          </Button>
        ) : null}
      </div>
      {item.outcome ? (
        <div className="space-y-1 text-sm text-slate-700">
          <p>
            <strong>{ui("Outcome:")}</strong> {item.outcome.label}
          </p>
          {item.outcome.notes ? (
            <p>
              <strong>{ui("Notes:")}</strong> {item.outcome.notes}
            </p>
          ) : null}
          <p className="text-xs text-slate-500">
            {item.outcome.recordedBy ?? ui("Recorder not provided")} ·{" "}
            {item.outcome.recordedAt
              ? new Date(item.outcome.recordedAt).toLocaleString()
              : ui("Time not provided")}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          {ui("No hiring outcome was supplied.")}
        </p>
      )}
      {editing ? (
        <div className="grid gap-3">
          <label className="space-y-1 text-sm font-medium">
            {ui("Outcome (entered by Employer)")}
            <select
              aria-describedby={
                errors.label ? `outcome-error-${item.id}` : undefined
              }
              aria-invalid={Boolean(errors.label)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 focus-visible:outline-2 focus-visible:outline-emerald-700"
              onChange={(event) => {
                setLabel(event.target.value);
                setErrors((current) => ({ ...current, label: undefined }));
              }}
              value={label}
            ><option value="">{ui("Choose a decision")}</option><option value="ACCEPTED">{ui("Accept candidate")}</option><option value="REJECTED">{ui("Reject candidate")}</option></select>
            {errors.label ? (
              <span
                className="block text-sm text-rose-700"
                id={`outcome-error-${item.id}`}
              >
                {ui(errors.label)}
              </span>
            ) : null}
          </label>
          <label className="space-y-1 text-sm font-medium">
            {ui("Notes (optional)")}
            <textarea
              maxLength={2000}
              className="min-h-20 w-full rounded-xl border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
              onChange={(event) => setNotes(event.target.value)}
              value={notes}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={saving} onClick={() => setConfirming(true)}>
              {ui("Review hiring decision")}
            </Button>
            <Button
              disabled={saving}
              onClick={() => setEditing(false)}
              variant="secondary"
            >
              {ui("Cancel")}
            </Button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p aria-live="polite" className="text-sm text-slate-700" role="status">
          {ui(error)}
        </p>
      ) : null}
      {confirming ? (
        <Modal
          aria-labelledby={`outcome-confirm-title-${item.id}`}
          onClose={() => {
            if (!saving) setConfirming(false);
          }}
          role="dialog"
        >
          <div className="w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 shadow-xl">
            <h2
              className="text-lg font-semibold"
              id={`outcome-confirm-title-${item.id}`}
            >
              {ui("Confirm hiring outcome")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {ui("This saves a final human hiring decision and notifies the candidate. Review the candidate and notes before confirming.")}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                disabled={saving}
                onClick={() => setConfirming(false)}
                variant="secondary"
              >
                {ui("Cancel")}
              </Button>
              <Button disabled={saving} onClick={() => void save()}>
                {saving ? ui("Saving…") : ui("Confirm")}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </Card>
  );
}

function InterviewInvitationForm({
  invitations,
  initialApplicationId,
  onSubmit,
  saving,
}: {
  invitations: Pick<InterviewInvitation,"applicationId"|"candidateName"|"jobTitle">[];
  initialApplicationId: string;
  onSubmit: (input: CreateInterviewInvitationInput) => Promise<boolean>;
  saving: boolean;
}) {
  const ui = useUiCopy();
  const [applicationId, setApplicationId] = useState(initialApplicationId);
  const [scheduledAt, setScheduledAt] = useState("");
  const [durationMin, setDurationMin] = useState("30");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<InvitationErrors>({});

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const scheduleIso = toScheduleIsoValue(scheduledAt);
    const input: CreateInterviewInvitationInput = {
      applicationId,
      scheduledAt: scheduleIso ?? scheduledAt,
      durationMin: Number(durationMin),
      meetingUrl: meetingUrl.trim() || null,
      location: location.trim() || null,
      notes: notes.trim() || null,
    };
    const nextErrors = validateInterviewInvitation(
      input,
      applications.map((application) => application.applicationId),
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const succeeded = await onSubmit(input);
    if (!succeeded) return;
    setApplicationId("");
    setScheduledAt("");
    setMeetingUrl("");
    setLocation("");
    setNotes("");
    setErrors({});
  };

  const applications = Array.from(
    new Map(invitations.map((item) => [item.applicationId, item])).values(),
  );
  return (
    <Card>
      <h2 className="text-lg font-semibold">
        {ui("Create interview invitation")}
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        {ui("Schedule is interpreted in your browser time zone and must start at least one hour from now. Invitations are saved and candidates are notified in the application.")}
      </p>
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          {ui("Application")}
          <select
            aria-describedby={
              errors.applicationId ? "invitation-application-error" : undefined
            }
            aria-invalid={Boolean(errors.applicationId)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => {
              setApplicationId(event.target.value);
              setErrors((current) => ({
                ...current,
                applicationId: undefined,
              }));
            }}
            value={applicationId}
          >
            <option value="">{ui("Select an application")}</option>
            {applications.map((item) => (
              <option key={item.applicationId} value={item.applicationId}>
                {item.candidateName} · {item.jobTitle}
              </option>
            ))}
          </select>
          {errors.applicationId ? (
            <p
              className="text-sm text-rose-700"
              id="invitation-application-error"
            >
              {ui(errors.applicationId)}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          {ui("Date and time (local)")}
          <input
            aria-describedby={
              errors.scheduledAt ? "invitation-scheduled-error" : undefined
            }
            aria-invalid={Boolean(errors.scheduledAt)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => {
              setScheduledAt(event.target.value);
              setErrors((current) => ({ ...current, scheduledAt: undefined }));
            }}
            type="datetime-local"
            value={scheduledAt}
          />
          {errors.scheduledAt ? (
            <p
              className="text-sm text-rose-700"
              id="invitation-scheduled-error"
            >
              {ui(errors.scheduledAt)}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          {ui("Duration (minutes)")}
          <input
            aria-describedby={
              errors.durationMin ? "invitation-duration-error" : undefined
            }
            aria-invalid={Boolean(errors.durationMin)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            min="15"
            max="180"
            onChange={(event) => {
              setDurationMin(event.target.value);
              setErrors((current) => ({ ...current, durationMin: undefined }));
            }}
            type="number"
            value={durationMin}
          />
          {errors.durationMin ? (
            <p className="text-sm text-rose-700" id="invitation-duration-error">
              {ui(errors.durationMin)}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          {ui("Meeting URL (optional)")}
          <input
            aria-describedby={
              errors.meetingUrl ? "invitation-meeting-url-error" : undefined
            }
            aria-invalid={Boolean(errors.meetingUrl)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => {
              setMeetingUrl(event.target.value);
              setErrors((current) => ({ ...current, meetingUrl: undefined }));
            }}
            type="url"
            value={meetingUrl}
          />
          {errors.meetingUrl ? (
            <p
              className="text-sm text-rose-700"
              id="invitation-meeting-url-error"
            >
              {ui(errors.meetingUrl)}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          {ui("Location (optional)")}
          <input
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => setLocation(event.target.value)}
            value={location}
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          {ui("Instructions (optional)")}
          <textarea
            className="min-h-24 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => setNotes(event.target.value)}
            value={notes}
          />
        </label>
        <div className="sm:col-span-2">
          <Button disabled={saving || applications.length === 0} type="submit">
            {saving ? ui("Saving…") : ui("Send invitation")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export { InterviewWorkspacePage };
