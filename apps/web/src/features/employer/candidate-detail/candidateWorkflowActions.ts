import type { CandidateWorkflowAction } from "./types";

export function isCandidateWorkflowAction(value: string | null): value is CandidateWorkflowAction {
  return value === "review" || value === "shortlist" || value === "accept" || value === "reject";
}

const actionsByStatus: Readonly<Record<string, readonly CandidateWorkflowAction[]>> = {
  SUBMITTED: ["review", "shortlist", "reject"],
  REVIEWING: ["shortlist", "reject"],
  SHORTLISTED: ["reject"],
  INTERVIEW: ["accept", "reject"],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

function getCandidateWorkflowActions(status: string | undefined): readonly CandidateWorkflowAction[] {
  return status ? actionsByStatus[status] ?? [] : [];
}

function getCandidateActionNoteLimit(action: CandidateWorkflowAction): number {
  return action === "reject" ? 2000 : action === "review" || action === "shortlist" || action === "accept" ? 1000 : 0;
}

export { getCandidateActionNoteLimit, getCandidateWorkflowActions };
