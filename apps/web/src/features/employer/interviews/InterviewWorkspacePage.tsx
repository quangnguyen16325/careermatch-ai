import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AlertTriangle, CalendarClock, RotateCw } from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import {
  UnavailableInterviewDataSource,
  UnavailableHiringOutcomeMutation,
  UnavailableInterviewInvitationMutation,
} from "./interviewDataSource";
import type {
  CreateInterviewInvitationInput,
  InterviewDataState,
  InterviewInvitation,
  InterviewInvitationMutation,
  InterviewDataSource,
  HiringOutcomeMutation,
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

type InterviewWorkspace = {
  source: InterviewDataSource;
  mutation: InterviewInvitationMutation;
  outcomeMutation: HiringOutcomeMutation;
};

const workspacePromise: Promise<InterviewWorkspace> = import.meta.env.DEV
  ? Promise.all([
      import("./developmentInterviewFixtures"),
      import("./interviewDataSource"),
    ]).then(([fixtureModule, sourceModule]) => {
      const source = new sourceModule.DevelopmentInterviewDataSource(
        fixtureModule.developmentInterviewFixtures,
      );
      const mutations = new sourceModule.DevelopmentInterviewMutations(source);
      return {
        source,
        mutation: mutations,
        outcomeMutation: mutations,
      };
    })
  : Promise.resolve({
      source: new UnavailableInterviewDataSource(),
      mutation: new UnavailableInterviewInvitationMutation(),
      outcomeMutation: new UnavailableHiringOutcomeMutation(),
    });

function InterviewWorkspacePage() {
  const submitGate = useRef(new SubmissionGate());
  const requestSequence = useRef(new InterviewRequestSequence());
  const mounted = useRef(false);
  const [state, setState] = useState<InterviewDataState>(
    import.meta.env.DEV
      ? { status: "loading" }
      : {
          status: "unavailable",
          message:
            "Interview scheduling APIs are not connected in this environment.",
        },
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async (): Promise<{
    requestId: number;
    state: InterviewDataState;
  }> => {
    const requestId = requestSequence.current.begin();
    if (!import.meta.env.DEV) {
      return {
        requestId,
        state: {
          status: "unavailable",
          message:
            "Interview scheduling APIs are not connected in this environment.",
        },
      };
    }
    try {
      const workspace = await workspacePromise;
      const data = await workspace.source.list();
      return {
        requestId,
        state: data.length ? { status: "success", data } : { status: "empty" },
      };
    } catch {
      return {
        requestId,
        state: {
          status: "error",
          message: "Interview preview data could not be loaded.",
        },
      };
    }
  }, []);

  useEffect(() => {
    const sequence = requestSequence.current;
    mounted.current = true;
    void load().then((result) => {
      if (sequence.isCurrent(result.requestId)) setState(result.state);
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
            "Development preview updated in memory only; no invitation was sent.",
          );
        }
        return true;
      } catch {
        if (mounted.current)
          setMessage("The preview could not be updated. Please retry.");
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
                        source: "development-preview",
                      }
                    : item,
                ),
              }
            : current,
        );
      }
      return result;
    } catch {
      return {
        ok: false,
        message: "The preview outcome could not be updated.",
      };
    }
  };

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Employer workspace / Development preview"
        title="Interview scheduling"
        description="Review interview invitations and create a development-only scheduling preview."
      />
      {!import.meta.env.DEV ? (
        <Card className="border border-amber-300 bg-amber-50" role="status">
          Interview APIs are unavailable. No sample records or scheduling
          actions are loaded in production.
        </Card>
      ) : null}
      {state.status === "loading" ? (
        <Card role="status">Loading interview invitations…</Card>
      ) : null}
      {state.status === "unavailable" ? (
        <Card role="status">{state.message}</Card>
      ) : null}
      {state.status === "error" ? (
        <Card className="space-y-3" role="alert">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertTriangle aria-hidden="true" size={17} />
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
            icon={<RotateCw aria-hidden="true" size={16} />}
          >
            Retry
          </Button>
        </Card>
      ) : null}
      {state.status === "empty" ? (
        <Card>No interview invitations are available.</Card>
      ) : null}
      {state.status === "success" ? (
        <>
          <section
            aria-labelledby="interview-list-heading"
            className="space-y-3"
          >
            <h2 className="text-lg font-semibold" id="interview-list-heading">
              Interview invitations
            </h2>
            {state.data.map((item) => (
              <div className="space-y-3" key={item.id}>
                <InterviewInvitationCard item={item} />
                <HiringOutcomePanel item={item} onRecord={recordOutcome} />
              </div>
            ))}
          </section>
          <InterviewInvitationForm
            invitations={state.data}
            onSubmit={createInvitation}
            saving={saving}
          />
        </>
      ) : null}
      {message ? (
        <p aria-live="polite" className="text-sm text-slate-700" role="status">
          {message}
        </p>
      ) : null}
    </WorkspaceLayout>
  );
}

function InterviewInvitationCard({ item }: { item: InterviewInvitation }) {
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
        <CalendarClock aria-hidden="true" size={16} />
        {formatInterviewSchedule(item.scheduledAt)} · {item.durationMin} minutes
      </p>
      <div className="border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-700">
            Candidate response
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
            {response.label}
          </StatusBadge>
        </div>
        {response.respondedAt ? (
          <p className="mt-1 text-xs text-slate-600">
            Response time: {response.respondedAt}
          </p>
        ) : null}
        {response.declineReason ? (
          <p className="mt-1 text-sm text-slate-600">
            Reason supplied: {response.declineReason}
          </p>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">
        {item.source === "backend"
          ? "Backend record"
          : "Development preview fixture"}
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
          "Development preview updated in memory only; outcome was not saved to a server.",
        );
        return true;
      } catch {
        setError(
          "Outcome preview update failed. Your text is still available to retry.",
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
        <h3 className="font-semibold">Human-entered hiring outcome</h3>
        {import.meta.env.DEV && !editing ? (
          <Button onClick={() => setEditing(true)} variant="secondary">
            {item.outcome ? "Edit preview outcome" : "Record preview outcome"}
          </Button>
        ) : null}
      </div>
      {item.outcome ? (
        <div className="space-y-1 text-sm text-slate-700">
          <p>
            <strong>Outcome:</strong> {item.outcome.label}
          </p>
          {item.outcome.notes ? (
            <p>
              <strong>Notes:</strong> {item.outcome.notes}
            </p>
          ) : null}
          <p className="text-xs text-slate-500">
            {item.outcome.recordedBy ?? "Recorder not provided"} ·{" "}
            {item.outcome.recordedAt
              ? new Date(item.outcome.recordedAt).toLocaleString()
              : "Time not provided"}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          No hiring outcome was supplied.
        </p>
      )}
      {editing ? (
        <div className="grid gap-3">
          <label className="space-y-1 text-sm font-medium">
            Outcome (entered by Employer)
            <input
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
            />
            {errors.label ? (
              <span
                className="block text-sm text-rose-700"
                id={`outcome-error-${item.id}`}
              >
                {errors.label}
              </span>
            ) : null}
          </label>
          <label className="space-y-1 text-sm font-medium">
            Notes (optional)
            <textarea
              className="min-h-20 w-full rounded-xl border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
              onChange={(event) => setNotes(event.target.value)}
              value={notes}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={saving} onClick={() => setConfirming(true)}>
              Review and save preview
            </Button>
            <Button
              disabled={saving}
              onClick={() => setEditing(false)}
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p aria-live="polite" className="text-sm text-slate-700" role="status">
          {error}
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
              Confirm preview outcome
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This records a human-entered value in development memory only. It
              does not persist to a backend.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                disabled={saving}
                onClick={() => setConfirming(false)}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button disabled={saving} onClick={() => void save()}>
                {saving ? "Saving preview…" : "Confirm"}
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
  onSubmit,
  saving,
}: {
  invitations: InterviewInvitation[];
  onSubmit: (input: CreateInterviewInvitationInput) => Promise<boolean>;
  saving: boolean;
}) {
  const [applicationId, setApplicationId] = useState("");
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
        Create interview invitation preview
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Schedule is interpreted in your browser time zone. The development
        action is not sent to an applicant.
      </p>
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          Application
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
            <option value="">Select an application</option>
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
              {errors.applicationId}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Date and time (local)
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
              {errors.scheduledAt}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Duration (minutes)
          <input
            aria-describedby={
              errors.durationMin ? "invitation-duration-error" : undefined
            }
            aria-invalid={Boolean(errors.durationMin)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            min="1"
            onChange={(event) => {
              setDurationMin(event.target.value);
              setErrors((current) => ({ ...current, durationMin: undefined }));
            }}
            type="number"
            value={durationMin}
          />
          {errors.durationMin ? (
            <p className="text-sm text-rose-700" id="invitation-duration-error">
              {errors.durationMin}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          Meeting URL (optional)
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
              {errors.meetingUrl}
            </p>
          ) : null}
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          Location (optional)
          <input
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => setLocation(event.target.value)}
            value={location}
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          Instructions (optional)
          <textarea
            className="min-h-24 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
            onChange={(event) => setNotes(event.target.value)}
            value={notes}
          />
        </label>
        <div className="sm:col-span-2">
          <Button disabled={saving || applications.length === 0} type="submit">
            {saving ? "Saving preview…" : "Create preview invitation"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export { InterviewWorkspacePage };
