import { useEffect, useMemo, useState } from "react";
import { EMPLOYER_LANE_ORDER, loadEmployerKanbanLane } from "./employerKanbanData";
import { getAvailableEmployerTransitions } from "../../kanban/applicationStatus";
import type { ApplicantDataSource } from "./applicantDataSource";
import type { Applicant, ApplicantListResult, ApplicantStatus } from "./types";
import { KanbanBoard, KanbanCard, KanbanColumn } from "../../kanban/components/KanbanBoard";
import { getCandidateDetailHref, getInterviewWorkspaceHref } from "../components/candidateWorkflowLinks";

type LaneState = { status: "loading" } | { status: "error"; message: string } | {
  status: "success"; applicants: Applicant[]; pagination: NonNullable<ApplicantListResult["pagination"]>; loadingMore: boolean;
};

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
  const statuses = useMemo(() => statusFilter === "all" ? EMPLOYER_LANE_ORDER : [statusFilter], [statusFilter]);
  const requestKey = `${jobId}|${query}|${statusFilter}|${attempt}`;
  const loadingLanes = Object.fromEntries(statuses.map((status) => [status, { status: "loading" }])) as Partial<Record<ApplicantStatus, LaneState>>;
  const lanes = laneResult.key === requestKey ? laneResult.lanes : loadingLanes;

  useEffect(() => {
    const controller = new AbortController();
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
    return () => { active = false; controller.abort(); };
  }, [jobId, query, source, statuses, attempt, requestKey]);

  async function loadMore(status: ApplicantStatus, lane: Extract<LaneState, { status: "success" }>) {
    setLaneResult((current) => ({ key: requestKey, lanes: { ...(current.key === requestKey ? current.lanes : {}), [status]: { ...lane, loadingMore: true } } }));
    try {
      const result = await loadEmployerKanbanLane(source, jobId, status, lane.pagination.page + 1, 8, query);
      setLaneResult((current) => {
        if (current.key !== requestKey) return current;
        const latest = current.lanes[status];
        if (!result || latest?.status !== "success") return current;
        return { ...current, lanes: { ...current.lanes, [status]: { status: "success", applicants: [...latest.applicants, ...result.applicants], pagination: result.pagination ?? latest.pagination, loadingMore: false } } };
      });
    } catch (error) {
      setLaneResult((current) => current.key !== requestKey ? current : ({ ...current, lanes: { ...current.lanes, [status]: { status: "error", message: error instanceof Error ? error.message : "Unable to load more applicants." } } }));
    }
  }

  return (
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
            emptyMessage="No applicants in this status."
          >
            {success?.applicants.map((applicant) => (
              <KanbanCard key={applicant.applicationId} label={`${applicant.candidateName}, ${status}`}>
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
          </KanbanColumn>
        );
      })}
    </KanbanBoard>
  );
}
