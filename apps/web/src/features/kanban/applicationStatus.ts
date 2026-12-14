import {
  APPLICATION_STATUSES,
  canWithdrawApplication,
  type StudentApplicationStatus,
} from "../student/applications/studentApplicationApi";

export { APPLICATION_STATUSES };

export type ApplicationLaneId = StudentApplicationStatus;
export type ApplicationAudience = "student" | "employer";

export type ApplicationLaneDefinition = {
  id: ApplicationLaneId;
  studentLabel: string;
  employerLabel: string;
  isTerminal: boolean;
};

export const APPLICATION_LANES: readonly ApplicationLaneDefinition[] = [
  { id: "SUBMITTED", studentLabel: "Applied", employerLabel: "Submitted", isTerminal: false },
  { id: "REVIEWING", studentLabel: "Reviewing", employerLabel: "Reviewing", isTerminal: false },
  { id: "SHORTLISTED", studentLabel: "Shortlisted", employerLabel: "Shortlisted", isTerminal: false },
  { id: "INTERVIEW", studentLabel: "Interview", employerLabel: "Interview", isTerminal: false },
  { id: "ACCEPTED", studentLabel: "Accepted", employerLabel: "Accepted", isTerminal: true },
  { id: "REJECTED", studentLabel: "Rejected", employerLabel: "Rejected", isTerminal: true },
  { id: "DECLINED", studentLabel: "Declined", employerLabel: "Declined", isTerminal: true },
  { id: "WITHDRAWN", studentLabel: "Withdrawn", employerLabel: "Withdrawn", isTerminal: true },
] as const satisfies readonly ApplicationLaneDefinition[];

const statusSet: ReadonlySet<string> = new Set(APPLICATION_STATUSES);
const lanesByStatus = new Map<ApplicationLaneId, ApplicationLaneDefinition>(
  APPLICATION_LANES.map((lane) => [lane.id, lane]),
);

export const STUDENT_LANE_ORDER: readonly ApplicationLaneId[] = APPLICATION_LANES.map(
  ({ id }) => id,
);

export function groupByApplicationLane<T extends { status: ApplicationLaneId }>(
  applications: readonly T[],
): Record<ApplicationLaneId, T[]> {
  const lanes = {} as Record<ApplicationLaneId, T[]>;
  for (const status of STUDENT_LANE_ORDER) lanes[status] = [];
  for (const application of applications) {
    lanes[applicationLaneForStatus(application.status)].push(application);
  }
  return lanes;
}

/** Employer's active workflow ends at INTERVIEW; outcomes remain distinct in a decision lane. */
export const EMPLOYER_LANE_ORDER: readonly ApplicationLaneId[] = [
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "DECLINED",
  "WITHDRAWN",
];

export function nextKanbanLaneIndex(current: number, direction: -1 | 1, count: number): number {
  if (count <= 0) return -1;
  return Math.min(count - 1, Math.max(0, current + direction));
}

export function isApplicationStatus(value: unknown): value is ApplicationLaneId {
  return typeof value === "string" && statusSet.has(value);
}

/** Status is its lane identity. Invalid runtime API data is rejected rather than defaulted. */
export function applicationLaneForStatus(
  status: ApplicationLaneId,
): ApplicationLaneId {
  if (!isApplicationStatus(status)) {
    throw new RangeError(`Unsupported application status: ${String(status)}`);
  }
  return status;
}

export function applicationLaneLabel(
  status: ApplicationLaneId,
  audience: ApplicationAudience,
): string {
  const lane = lanesByStatus.get(applicationLaneForStatus(status));
  if (!lane) {
    throw new RangeError(`Unsupported application status: ${String(status)}`);
  }
  return audience === "student" ? lane.studentLabel : lane.employerLabel;
}

export function isTerminalApplicationStatus(
  status: ApplicationLaneId,
): boolean {
  const lane = lanesByStatus.get(applicationLaneForStatus(status));
  if (!lane) {
    throw new RangeError(`Unsupported application status: ${String(status)}`);
  }
  return lane.isTerminal;
}

export type EmployerTransitionKind =
  | "mark-reviewing"
  | "shortlist"
  | "schedule-interview"
  | "accept"
  | "reject";

export type EmployerTransition = {
  from: ApplicationLaneId;
  to: ApplicationLaneId;
  kind: EmployerTransitionKind;
  /** Whether the UI should ask the Employer to confirm this consequential decision. */
  requiresConfirmation: boolean;
  /** Interview scheduling needs its own form; notes are optional for other mutations. */
  requiredInput: "interview-details" | null;
};

const transition = (
  from: ApplicationLaneId,
  to: ApplicationLaneId,
  kind: EmployerTransitionKind,
  requiresConfirmation = false,
  requiredInput: EmployerTransition["requiredInput"] = null,
): EmployerTransition => ({ from, to, kind, requiresConfirmation, requiredInput });

const employerTransitions: Partial<
  Record<ApplicationLaneId, Partial<Record<ApplicationLaneId, EmployerTransition>>>
> = {
  SUBMITTED: {
    REVIEWING: transition("SUBMITTED", "REVIEWING", "mark-reviewing"),
    SHORTLISTED: transition("SUBMITTED", "SHORTLISTED", "shortlist", true),
    REJECTED: transition("SUBMITTED", "REJECTED", "reject", true),
  },
  REVIEWING: {
    SHORTLISTED: transition("REVIEWING", "SHORTLISTED", "shortlist", true),
    REJECTED: transition("REVIEWING", "REJECTED", "reject", true),
  },
  SHORTLISTED: {
    INTERVIEW: transition("SHORTLISTED", "INTERVIEW", "schedule-interview", false, "interview-details"),
    REJECTED: transition("SHORTLISTED", "REJECTED", "reject", true),
  },
  INTERVIEW: {
    ACCEPTED: transition("INTERVIEW", "ACCEPTED", "accept", true),
    REJECTED: transition("INTERVIEW", "REJECTED", "reject", true),
  },
};

/** Returns the backend-supported Employer action, or null for an invalid transition. */
export function getEmployerTransition(
  from: ApplicationLaneId,
  to: ApplicationLaneId,
): EmployerTransition | null {
  if (!isApplicationStatus(from) || !isApplicationStatus(to)) {
    return null;
  }
  return employerTransitions[from]?.[to] ?? null;
}

export function getAvailableEmployerTransitions(
  from: ApplicationLaneId,
): EmployerTransition[] {
  return EMPLOYER_LANE_ORDER.flatMap((to) => {
    const candidate = getEmployerTransition(from, to);
    return candidate ? [candidate] : [];
  });
}

/** Student can only request withdrawal through its dedicated endpoint, never set a lane. */
export function canStudentWithdrawFromLane(status: ApplicationLaneId): boolean {
  if (!isApplicationStatus(status)) {
    return false;
  }
  return canWithdrawApplication(status);
}
