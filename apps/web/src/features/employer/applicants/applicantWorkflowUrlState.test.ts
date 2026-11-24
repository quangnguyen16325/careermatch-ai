import { describe, expect, it } from "vitest";
import {
  parseApplicantWorkflowUrlState,
  serializeApplicantWorkflowUrlState,
} from "./applicantWorkflowUrlState";

describe("applicant workflow URL state", () => {
  it("restores job, search, status, local ranking filters and page", () => {
    expect(
      parseApplicantWorkflowUrlState(
        "?jobId=job-1&search=Ada&status=REVIEWING&scoreBand=high&sort=score-desc&page=3",
      ),
    ).toEqual({
      jobId: "job-1",
      filters: {
        query: "Ada",
        status: "REVIEWING",
        scoreBand: "high",
        sort: "score-desc",
      },
      page: 3,
    });
  });

  it("uses safe defaults for invalid state and rejects overlong search", () => {
    expect(
      parseApplicantWorkflowUrlState(
        `?status=UNKNOWN&scoreBand=invalid&page=-3&search=${"x".repeat(101)}`,
      ),
    ).toEqual({
      jobId: "",
      filters: { query: "", status: "all", scoreBand: "all", sort: "newest" },
      page: 1,
    });
  });

  it("omits defaults when serializing and round trips non-default filters", () => {
    const state = {
      jobId: "job-1",
      filters: {
        query: "Ada Lovelace",
        status: "REVIEWING" as const,
        scoreBand: "high" as const,
        sort: "score-desc" as const,
      },
      page: 2,
    };
    const serialized = serializeApplicantWorkflowUrlState(state);
    expect(parseApplicantWorkflowUrlState(serialized)).toEqual(state);
  });
});
