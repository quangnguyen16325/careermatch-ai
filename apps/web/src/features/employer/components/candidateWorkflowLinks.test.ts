import { describe, expect, it } from "vitest";
import {
  getApplicantListHref,
  getApplicationIdFromSearch,
  getCandidateDetailHref,
  getInterviewWorkspaceHref,
} from "./candidateWorkflowLinks";

describe("Employer candidate workflow links", () => {
  it("encodes identifiers when linking to the interview workspace", () => {
    expect(getInterviewWorkspaceHref("application/with space")).toBe(
      "/interviews?applicationId=application%2Fwith%20space",
    );
  });

  it("returns to the applicant list for the same job", () => {
    expect(getApplicantListHref("job with space")).toBe(
      "/applicants?jobId=job%20with%20space",
    );
  });

  it("preserves the list URL when opening a candidate and rejects unsafe return paths", () => {
    const href = getCandidateDetailHref("app-1", "?jobId=job-1&page=2");
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("applicationId")).toBe("app-1");
    expect(params.get("returnTo")).toBe("/applicants?jobId=job-1&page=2");
    expect(getApplicantListHref("job-1", "//malicious.example")).toBe(
      "/applicants?jobId=job-1",
    );
    expect(getApplicantListHref("job-1", "/applicants.html?jobId=job-1")).toBe(
      "/applicants?jobId=job-1",
    );
  });

  it("carries a requested backend-supported action into candidate review", () => {
    const href = getCandidateDetailHref("app-1", "?jobId=job-1", "shortlist");
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("action")).toBe("shortlist");
    expect(params.get("returnTo")).toBe("/applicants?jobId=job-1");
  });

  it("reads and trims application context from the workspace URL", () => {
    expect(getApplicationIdFromSearch("?applicationId=%20app-1%20")).toBe(
      "app-1",
    );
    expect(getApplicationIdFromSearch("?jobId=job-1")).toBe("");
  });
});
