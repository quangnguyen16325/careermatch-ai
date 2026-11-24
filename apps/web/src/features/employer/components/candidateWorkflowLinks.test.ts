import { describe, expect, it } from "vitest";
import {
  getApplicantListHref,
  getApplicationIdFromSearch,
  getInterviewWorkspaceHref,
} from "./candidateWorkflowLinks";

describe("Employer candidate workflow links", () => {
  it("encodes identifiers when linking to the interview workspace", () => {
    expect(getInterviewWorkspaceHref("application/with space")).toBe(
      "/interviews.html?applicationId=application%2Fwith%20space",
    );
  });

  it("returns to the applicant list for the same job", () => {
    expect(getApplicantListHref("job with space")).toBe(
      "/applicants.html?jobId=job%20with%20space",
    );
  });

  it("reads and trims application context from the workspace URL", () => {
    expect(getApplicationIdFromSearch("?applicationId=%20app-1%20")).toBe(
      "app-1",
    );
    expect(getApplicationIdFromSearch("?jobId=job-1")).toBe("");
  });
});
