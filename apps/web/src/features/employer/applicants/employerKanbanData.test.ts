import { describe, expect, it, vi } from "vitest";
import type { ApplicantDataSource } from "./applicantDataSource";
import type { Applicant } from "./types";
import { decideEmployerKanbanDrop, EMPLOYER_LANE_ORDER, loadEmployerKanbanLane, mergeApplicantLanePages } from "./employerKanbanData";

describe("employer Kanban lane loading", () => {
  const applicant = (applicationId: string, candidateName: string): Applicant => ({
    applicationId, jobId: "job-1", candidateName, candidateEmail: `${applicationId}@example.com`,
    status: "REVIEWING", submittedAt: "2026-11-22T00:00:00.000Z", matchScore: null, rankingEvidence: null,
    matchStatus: "UNAVAILABLE",
  });

  it("uses one supported status-filtered page per lane", async () => {
    const listForJob = vi.fn().mockResolvedValue({
      job: { id: "job-1", title: "Engineer" },
      applicants: [],
      pagination: { total: 17, page: 2, pageSize: 8, totalPages: 3 },
    });
    const source: ApplicantDataSource = { listForJob };
    const signal = new AbortController().signal;

    await expect(loadEmployerKanbanLane(source, "job-1", "REVIEWING", 2, 8, "Ada", signal)).resolves.toMatchObject({
      pagination: { total: 17, page: 2, totalPages: 3 },
    });
    expect(listForJob).toHaveBeenCalledWith("job-1", { status: "REVIEWING", page: 2, pageSize: 8, search: "Ada" }, signal);
  });

  it("covers only the backend application statuses", () => {
    expect(EMPLOYER_LANE_ORDER).toEqual([
      "SUBMITTED", "REVIEWING", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED", "DECLINED", "WITHDRAWN",
    ]);
    expect(EMPLOYER_LANE_ORDER).not.toContain("SAVED");
  });

  it("deduplicates an overlapping page without replacing the already displayed record", () => {
    const existing = [applicant("app-1", "Earlier")];
    const incoming = [
      applicant("app-1", "Stale duplicate"),
      applicant("app-2", "New applicant"),
    ];
    expect(mergeApplicantLanePages(existing, incoming).map((applicant) => applicant.candidateName)).toEqual([
      "Earlier", "New applicant",
    ]);
  });

  it("routes only valid same-job drops to their existing action workflow", () => {
    expect(decideEmployerKanbanDrop("job-1", "job-1", "SUBMITTED", "REVIEWING")).toEqual({ kind: "candidate-action", action: "review" });
    expect(decideEmployerKanbanDrop("job-1", "job-1", "SHORTLISTED", "INTERVIEW")).toEqual({ kind: "schedule-interview" });
    expect(decideEmployerKanbanDrop("job-1", "job-1", "INTERVIEW", "INTERVIEW")).toEqual({ kind: "blocked", reason: "same-lane" });
    expect(decideEmployerKanbanDrop("job-1", "job-1", "SUBMITTED", "ACCEPTED")).toEqual({ kind: "blocked", reason: "invalid-transition" });
    expect(decideEmployerKanbanDrop("job-other", "job-1", "SUBMITTED", "REVIEWING")).toEqual({ kind: "blocked", reason: "different-job" });
  });
});
