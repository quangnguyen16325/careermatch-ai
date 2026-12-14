import { EMPLOYER_LANE_ORDER, getEmployerTransition, type ApplicationLaneId } from "../../kanban/applicationStatus";
import type { ApplicantDataSource, ApplicantDataSourceQuery } from "./applicantDataSource";
import type { ApplicantListResult } from "./types";
import type { Applicant } from "./types";
import type { CandidateWorkflowAction } from "../candidate-detail/types";

export { EMPLOYER_LANE_ORDER };

export type EmployerKanbanDropDecision =
  | { kind: "blocked"; reason: "different-job" | "same-lane" | "invalid-transition" }
  | { kind: "schedule-interview" }
  | { kind: "candidate-action"; action: CandidateWorkflowAction };

export function decideEmployerKanbanDrop(
  applicationJobId: string,
  boardJobId: string,
  from: ApplicationLaneId,
  to: ApplicationLaneId,
): EmployerKanbanDropDecision {
  if (applicationJobId !== boardJobId) return { kind: "blocked", reason: "different-job" };
  if (from === to) return { kind: "blocked", reason: "same-lane" };
  const transition = getEmployerTransition(from, to);
  if (!transition) return { kind: "blocked", reason: "invalid-transition" };
  if (transition.kind === "schedule-interview") return { kind: "schedule-interview" };
  const action: CandidateWorkflowAction = transition.kind === "mark-reviewing" ? "review" : transition.kind;
  return { kind: "candidate-action", action };
}

export function mergeApplicantLanePages(existing: readonly Applicant[], incoming: readonly Applicant[]): Applicant[] {
  const merged = new Map(existing.map((applicant) => [applicant.applicationId, applicant]));
  for (const applicant of incoming) {
    if (!merged.has(applicant.applicationId)) merged.set(applicant.applicationId, applicant);
  }
  return [...merged.values()];
}

/** Each lane is a backend status-filtered page; counts and pagination stay server-owned. */
export function loadEmployerKanbanLane(
  source: ApplicantDataSource,
  jobId: string,
  status: ApplicationLaneId,
  page = 1,
  pageSize = 8,
  search = "",
  signal?: AbortSignal,
): Promise<ApplicantListResult | null> {
  const query: ApplicantDataSourceQuery = { status, page, pageSize, search };
  return source.listForJob(jobId, query, signal);
}
