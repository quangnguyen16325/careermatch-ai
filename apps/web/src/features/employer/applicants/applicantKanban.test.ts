import { describe, expect, it } from "vitest";

import type { Applicant } from "./types";
import { groupApplicantsByStatus } from "./applicantKanban";

function applicant(
  applicationId: string,
  status: Applicant["status"],
): Applicant {
  return {
    applicationId,
    jobId: "job-1",
    candidateName: "Candidate",
    candidateEmail: `${applicationId}@example.com`,
    status,
    submittedAt: "2026-12-01T00:00:00.000Z",
    matchStatus: "PENDING",
    matchScore: null,
    rankingEvidence: null,
  };
}

describe("applicant kanban grouping", () => {
  it("groups applicants by status without dropping them", () => {
    const applicants = [
      applicant("application-1", "SUBMITTED"),
      applicant("application-2", "INTERVIEW"),
      applicant("application-3", "REJECTED"),
      applicant("application-4", "DECLINED"),
    ];

    const grouped = groupApplicantsByStatus(applicants);

    expect(grouped.SUBMITTED.map(({ applicationId }) => applicationId)).toEqual(
      ["application-1"],
    );
    expect(grouped.INTERVIEW.map(({ applicationId }) => applicationId)).toEqual(
      ["application-2"],
    );
    expect(grouped.REJECTED.map(({ applicationId }) => applicationId)).toEqual([
      "application-3",
    ]);
    expect(grouped.DECLINED.map(({ applicationId }) => applicationId)).toEqual([
      "application-4",
    ]);
    expect(
      Object.values(grouped).reduce((total, lane) => total + lane.length, 0),
    ).toBe(applicants.length);
  });
});
