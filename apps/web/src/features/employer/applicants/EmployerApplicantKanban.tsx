import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { EMPLOYER_LANE_ORDER, decideEmployerKanbanDrop, loadEmployerKanbanLane, mergeApplicantLanePages } from "./employerKanbanData";
import { getAvailableEmployerTransitions, isApplicationStatus } from "../../kanban/applicationStatus";
import type { ApplicantDataSource } from "./applicantDataSource";
import type { Applicant, ApplicantListResult, ApplicantStatus } from "./types";
import { KanbanBoard, KanbanCard, KanbanColumn } from "../../kanban/components/KanbanBoard";
import { getCandidateDetailHref, getInterviewWorkspaceHref } from "../components/candidateWorkflowLinks";

type LaneState = { status: "loading" } | { status: "error"; message: string } | {
  status: "success"; applicants: Applicant[]; pagination: NonNullable<ApplicantListResult["pagination"]>; loadingMore: boolean; loadMoreError?: string;
};
type DragPayload = { applicationId: string; jobId: string; status: ApplicantStatus };

export function EmployerApplicantKanban({
  jobId,
  query,
  statusFilter,
  source,
}: {
  jobId: string;
  query: string;
  statusFilter: ApplicantStatus | "all";
  source: ApplicantDataSource;
}) {
  const [laneResult, setLaneResult] = useState<{ key: string; lanes: Partial<Record<ApplicantStatus, LaneState>> }>({ key: "", lanes: {} });
  const [attempt, setAttempt] = useState(0);
  const [dropTarget, setDropTarget] = useState<ApplicantStatus | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const dragPayload = useRef<DragPayload | null>(null);
  const loadMoreInFlight = useRef(new Set<string>());
  const loadMoreControllers = useRef(new Map<string, AbortController>());
  const statuses = useMemo(() => statusFilter === "all" ? EMPLOYER_LANE_ORDER : [statusFilter], [statusFilter]);
  const requestKey = `${jobId}|${query}|${statusFilter}|${attempt}`;
  const loadingLanes = Object.fromEntries(statuses.map((status) => [status, { status: "loading" }])) as Partial<Record<ApplicantStatus, LaneState>>;
  const lanes = laneResult.key === requestKey ? laneResult.lanes : loadingLanes;

  function readDragPayload(raw: string): DragPayload | null {
    try {
      const value: unknown = JSON.parse(raw);
      if (typeof value !== "object" || value === null || !("applicationId" in value) || !("jobId" in value) || !("status" in value)) return null;
      const payload = value as { applicationId: unknown; jobId: unknown; status: unknown };
      if (typeof payload.applicationId !== "string" || typeof payload.jobId !== "string" || !isApplicationStatus(payload.status)) return null;
      return { applicationId: payload.applicationId, jobId: payload.jobId, status: payload.status };
    } catch {
      return null;
    }
  }

  function handleCardDragStart(event: DragEvent<HTMLElement>, applicant: Applicant) {
    const payload = { applicationId: applicant.applicationId, jobId, status: applicant.status };
    dragPayload.current = payload;
    event.dataTransfer.setData("application/json", JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setAnnouncement(`Moving ${applicant.candidateName} from ${applicant.status.replaceAll("_", " ")}.`);
  }

  function handleLaneDragOver(event: DragEvent<HTMLElement>, target: ApplicantStatus) {
    const payload = dragPayload.current;
    if (payload && payload.jobId === jobId) {
      event.preventDefault();
      const decision = decideEmployerKanbanDrop(payload.jobId, jobId, payload.status, target);
      const valid = decision.kind !== "blocked";
      event.dataTransfer.dropEffect = valid ? "move" : "none";
      setDropTarget(valid ? target : null);
    }
  }

  function handleLaneDrop(event: DragEvent<HTMLElement>, target: ApplicantStatus) {
    event.preventDefault();
    setDropTarget(null);
    const payload = dragPayload.current ?? readDragPayload(event.dataTransfer.getData("application/json"));
    dragPayload.current = null;
    if (!payload || payload.jobId !== jobId) {
      setAnnouncement("This application belongs to a different job or could not be identified.");
      return;
    }
    const decision = decideEmployerKanbanDrop(payload.jobId, jobId, payload.status, target);
    if (decision.kind === "blocked") {
      const messages = {
        "different-job": "This application belongs to a different job.",
        "same-lane": "The application is already in this lane.",
        "invalid-transition": "That status transition is not supported.",
      };
      setAnnouncement(messages[decision.reason]);
      return;
    }
    if (decision.kind === "schedule-interview") {
      setAnnouncement("Opening interview scheduling. The status changes only after the server confirms the interview.");
      window.location.assign(getInterviewWorkspaceHref(payload.applicationId));
      return;
    }
    const action = decision.action;
    setAnnouncement(`Review and confirm ${action} for this application.`);
    window.location.assign(getCandidateDetailHref(payload.applicationId, window.location.search, action));
  }

  useEffect(() => {
    const controller = new AbortController();
    const activeLoadMoreControllers = loadMoreControllers.current;
    const activeLoadMoreIds = loadMoreInFlight.current;
    let active = true;
    const updateLane = (status: ApplicantStatus, lane: LaneState) => {
      setLaneResult((current) => ({
        key: requestKey,
        lanes: { ...(current.key === requestKey ? current.lanes : {}), [status]: lane },
      }));
    };
    void Promise.all(statuses.map(async (status) => {
      try {
        const result = await loadEmployerKanbanLane(source, jobId, status, 1, 8, query, controller.signal);
        if (!active) return;
        if (!result) {
          updateLane(status, { status: "success", applicants: [], pagination: { total: 0, page: 1, pageSize: 8, totalPages: 0 }, loadingMore: false });
          return;
        }
        updateLane(status, { status: "success", applicants: result.applicants, pagination: result.pagination ?? { total: result.applicants.length, page: 1, pageSize: result.applicants.length || 8, totalPages: 1 }, loadingMore: false });
      } catch (error) {
        if (active && !controller.signal.aborted) updateLane(status, { status: "error", message: error instanceof Error ? error.message : "Unable to load this lane." });
      }
    }));
    return () => {
      active = false;
      controller.abort();
      for (const pending of activeLoadMoreControllers.values()) pending.abort();
      activeLoadMoreControllers.clear();
      activeLoadMoreIds.clear();
    };
  }, [jobId, query, source, statuses, attempt, requestKey]);

  async function loadMore(status: ApplicantStatus, lane: Extract<LaneState, { status: "success" }>) {
    const requestId = `${requestKey}:${status}`;
    if (loadMoreInFlight.current.has(requestId)) return;
    loadMoreInFlight.current.add(requestId);
    const controller = new AbortController();
    loadMoreControllers.current.set(requestId, controller);
    setLaneResult((current) => current.key !== requestKey ? current : ({ ...current, lanes: { ...current.lanes, [status]: { ...lane, loadingMore: true, loadMoreError: undefined } } }));
    try {
      const result = await loadEmployerKanbanLane(source, jobId, status, lane.pagination.page + 1, 8, query, controller.signal);
      if (controller.signal.aborted) return;
      setLaneResult((current) => {
        if (current.key !== requestKey) return current;
        const latest = current.lanes[status];
        if (!result || latest?.status !== "success") return current;
        return { ...current, lanes: { ...current.lanes, [status]: { status: "success", applicants: mergeApplicantLanePages(latest.applicants, result.applicants), pagination: result.pagination ?? latest.pagination, loadingMore: false } } };
      });
    } catch (error) {
      if (!controller.signal.aborted) setLaneResult((current) => {
        const latest = current.key === requestKey ? current.lanes[status] : null;
        if (!latest || latest.status !== "success") return current;
        return { ...current, lanes: { ...current.lanes, [status]: { ...latest, loadingMore: false, loadMoreError: error instanceof Error ? error.message : "Unable to load more applicants." } } };
      });
    } finally {
      loadMoreControllers.current.delete(requestId);
      loadMoreInFlight.current.delete(requestId);
    }
  }

  return (
    <div className="space-y-2">
    <p className="text-sm text-slate-600">Drag an application to a supported status to open its existing confirmation workflow. You can also use the keyboard-accessible action links on each card.</p>
    <p aria-live="polite" className="sr-only" role="status">{announcement}</p>
    <KanbanBoard label="Employer applicant pipeline" description="Applications are loaded from the backend by status lane.">
      {statuses.map((status) => {
        const lane = lanes[status];
        const success = lane?.status === "success" ? lane : null;
        return (
          <KanbanColumn
            key={status}
            id={`employer-${status.toLowerCase()}`}
            label={status.replaceAll("_", " ")}
            count={success?.pagination.total ?? 0}
            itemsCount={success?.applicants.length ?? 0}
            loading={lane?.status === "loading"}
            error={lane?.status === "error" ? lane.message : null}
            onRetry={() => setAttempt((value) => value + 1)}
            hasMore={Boolean(success && success.pagination.page < success.pagination.totalPages)}
            loadingMore={success?.loadingMore}
            onLoadMore={() => { if (success) void loadMore(status, success); }}
            dropTarget={dropTarget === status}
            onDragOver={(event) => handleLaneDragOver(event, status)}
            onDrop={(event) => handleLaneDrop(event, status)}
            emptyMessage="No applicants in this status."
          >
            {success?.applicants.map((applicant) => (
              <KanbanCard key={applicant.applicationId} label={`${applicant.candidateName}, ${status}`} draggable={getAvailableEmployerTransitions(status).length > 0} onDragStart={(event) => handleCardDragStart(event, applicant)} onDragEnd={() => { dragPayload.current = null; setDropTarget(null); }}>
                <p className="truncate font-semibold text-slate-950">{applicant.candidateName}</p>
                <p className="mt-1 break-all text-sm text-slate-600">{applicant.candidateEmail}</p>
                <time className="mt-3 block text-xs text-slate-500" dateTime={applicant.submittedAt}>{new Date(applicant.submittedAt).toLocaleDateString()}</time>
                <p className="mt-2 text-xs text-slate-500">{applicant.matchScore === null ? "Match score unavailable" : `Backend match score ${applicant.matchScore}%`}</p>
                {getAvailableEmployerTransitions(status).length ? (
                  <p className="mt-2 text-xs text-slate-600">
                    Available next steps: {getAvailableEmployerTransitions(status).map(({ to }) => to.replaceAll("_", " ")).join(", ")}
                  </p>
                ) : <p className="mt-2 text-xs text-slate-600">This application is in a terminal status.</p>}
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <a className="min-h-10 rounded-lg px-2 py-2 text-sm font-semibold text-emerald-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-700" href={getCandidateDetailHref(applicant.applicationId, window.location.search)}>{getAvailableEmployerTransitions(status).length ? "Review valid actions" : "View decision details"}</a>
                  {status === "INTERVIEW" ? <a className="min-h-10 rounded-lg px-2 py-2 text-sm font-semibold text-indigo-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-indigo-700" href={getInterviewWorkspaceHref(applicant.applicationId)}>Interview workspace</a> : null}
                </div>
              </KanbanCard>
            ))}
            {success?.loadMoreError ? <div role="alert" className="rounded-lg bg-rose-50 p-2 text-xs text-rose-800">{success.loadMoreError}<button type="button" className="ml-2 underline" onClick={() => { if (success) void loadMore(status, success); }}>Retry</button></div> : null}
          </KanbanColumn>
        );
      })}
    </KanbanBoard>
    </div>
  );
}
