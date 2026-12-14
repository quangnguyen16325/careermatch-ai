import { describe, expect, it } from "vitest";
import {
  APPLICATION_LANES,
  APPLICATION_STATUSES,
  EMPLOYER_LANE_ORDER,
  STUDENT_LANE_ORDER,
  applicationLaneForStatus,
  applicationLaneLabel,
  canStudentWithdrawFromLane,
  getEmployerTransition,
  getAvailableEmployerTransitions,
  groupByApplicationLane,
  isApplicationStatus,
  isTerminalApplicationStatus,
} from "./applicationStatus";

describe("application lane mapping", () => {
  it("maps every backend status to exactly one same-identity lane", () => {
    expect(APPLICATION_LANES.map(({ id }) => id)).toEqual(APPLICATION_STATUSES);
    for (const status of APPLICATION_STATUSES) {
      expect(applicationLaneForStatus(status)).toBe(status);
    }
  });

  it("defines a stable lane order for both audiences", () => {
    expect(STUDENT_LANE_ORDER).toEqual([
      "SUBMITTED", "REVIEWING", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED", "DECLINED", "WITHDRAWN",
    ]);
    expect(EMPLOYER_LANE_ORDER).toEqual([
      "SUBMITTED", "REVIEWING", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED", "DECLINED", "WITHDRAWN",
    ]);
  });

  it.each([
    ["SUBMITTED", "Applied", "Submitted"],
    ["REVIEWING", "Reviewing", "Reviewing"],
    ["SHORTLISTED", "Shortlisted", "Shortlisted"],
    ["INTERVIEW", "Interview", "Interview"],
    ["ACCEPTED", "Accepted", "Accepted"],
    ["REJECTED", "Rejected", "Rejected"],
    ["DECLINED", "Declined", "Declined"],
    ["WITHDRAWN", "Withdrawn", "Withdrawn"],
  ] as const)("uses audience labels for %s", (status, studentLabel, employerLabel) => {
    expect(applicationLaneLabel(status, "student")).toBe(studentLabel);
    expect(applicationLaneLabel(status, "employer")).toBe(employerLabel);
  });

  it("marks accepted, rejected, declined and withdrawn as terminal", () => {
    expect(APPLICATION_STATUSES.filter(isTerminalApplicationStatus)).toEqual([
      "ACCEPTED", "REJECTED", "DECLINED", "WITHDRAWN",
    ]);
  });

  it("rejects unknown API statuses instead of silently mapping them", () => {
    expect(isApplicationStatus("SAVED")).toBe(false);
    expect(() => applicationLaneForStatus("SAVED" as never)).toThrow(
      "Unsupported application status: SAVED",
    );
  });

  it("keeps Saved Jobs outside the application lifecycle", () => {
    expect(isApplicationStatus("SAVED_JOB")).toBe(false);
  });

  it("groups applications into every lane without losing empty lanes", () => {
    const grouped = groupByApplicationLane([
      { id: "a", status: "SUBMITTED" as const },
      { id: "b", status: "INTERVIEW" as const },
      { id: "c", status: "SUBMITTED" as const },
      { id: "d", status: "DECLINED" as const },
    ]);
    expect(grouped.SUBMITTED.map(({ id }) => id)).toEqual(["a", "c"]);
    expect(grouped.INTERVIEW.map(({ id }) => id)).toEqual(["b"]);
    expect(grouped.DECLINED.map(({ id }) => id)).toEqual(["d"]);
    expect(grouped.ACCEPTED).toEqual([]);
  });
});

describe("Employer transition mapping", () => {
  it("exposes only backend-supported next actions and no actions for terminal outcomes", () => {
    expect(getAvailableEmployerTransitions("SUBMITTED").map(({ to }) => to)).toEqual([
      "REVIEWING", "SHORTLISTED", "REJECTED",
    ]);
    expect(getAvailableEmployerTransitions("SHORTLISTED").map(({ kind }) => kind)).toEqual([
      "schedule-interview", "reject",
    ]);
    expect(getAvailableEmployerTransitions("ACCEPTED")).toEqual([]);
    expect(getAvailableEmployerTransitions("WITHDRAWN")).toEqual([]);
  });

  const allowed: readonly [
    Parameters<typeof getEmployerTransition>[0],
    Parameters<typeof getEmployerTransition>[1],
    string,
  ][] = [
    ["SUBMITTED", "REVIEWING", "mark-reviewing"],
    ["SUBMITTED", "SHORTLISTED", "shortlist"],
    ["SUBMITTED", "REJECTED", "reject"],
    ["REVIEWING", "SHORTLISTED", "shortlist"],
    ["REVIEWING", "REJECTED", "reject"],
    ["SHORTLISTED", "INTERVIEW", "schedule-interview"],
    ["SHORTLISTED", "REJECTED", "reject"],
    ["INTERVIEW", "ACCEPTED", "accept"],
    ["INTERVIEW", "REJECTED", "reject"],
  ];
  const invalidTransitions = APPLICATION_STATUSES.flatMap((from) =>
    APPLICATION_STATUSES.filter(
      (to) => !allowed.some(([allowedFrom, allowedTo]) => allowedFrom === from && allowedTo === to),
    ).map((to) => [from, to] as const),
  );

  it.each(allowed)("allows %s -> %s via %s", (from, to, kind) => {
    expect(getEmployerTransition(from, to)).toMatchObject({ from, to, kind });
  });

  it.each(invalidTransitions)("rejects unsupported Employer transition %s -> %s", (from, to) => {
    expect(getEmployerTransition(from, to)).toBeNull();
  });

  it("routes SHORTLISTED -> INTERVIEW through interview scheduling", () => {
    expect(getEmployerTransition("SHORTLISTED", "INTERVIEW")).toMatchObject({
      kind: "schedule-interview",
      requiredInput: "interview-details",
    });
    expect(getEmployerTransition("SHORTLISTED", "INTERVIEW")?.kind).not.toBe("mark-reviewing");
  });

  it("marks consequential decisions for confirmation", () => {
    expect(getEmployerTransition("SUBMITTED", "REVIEWING")?.requiresConfirmation).toBe(false);
    expect(getEmployerTransition("SUBMITTED", "SHORTLISTED")?.requiresConfirmation).toBe(true);
    expect(getEmployerTransition("INTERVIEW", "ACCEPTED")?.requiresConfirmation).toBe(true);
    expect(getEmployerTransition("INTERVIEW", "REJECTED")?.requiresConfirmation).toBe(true);
  });

  it("does not give Employer a withdrawal transition", () => {
    for (const from of APPLICATION_STATUSES) {
      expect(getEmployerTransition(from, "WITHDRAWN")).toBeNull();
    }
  });
});

describe("Student withdrawal affordance", () => {
  it.each(["SUBMITTED", "REVIEWING", "SHORTLISTED"] as const)(
    "allows withdrawal request from %s via the dedicated flow",
    (status) => expect(canStudentWithdrawFromLane(status)).toBe(true),
  );

  it.each(["INTERVIEW", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const)(
    "does not allow withdrawal request from %s",
    (status) => expect(canStudentWithdrawFromLane(status)).toBe(false),
  );

  it("does not treat an unknown status as withdrawable", () => {
    expect(canStudentWithdrawFromLane("SAVED" as never)).toBe(false);
  });
});
