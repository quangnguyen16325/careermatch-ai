import { describe, expect, it } from "vitest";
import {
  DevelopmentFixtureApplicantDataSource,
  UnavailableApplicantDataSource,
} from "./applicantDataSource";
import { developmentApplicantFixtures } from "./mockApplicantFixtures";

describe("applicant data source selection", () => {
  it("provides explicitly labeled development fixtures in development", async () => {
    const result = await new DevelopmentFixtureApplicantDataSource(
      developmentApplicantFixtures,
    ).listForJob("dev-job-backend");
    expect(result?.job.title).toContain("development sample");
    expect(result?.applicants[0].matchScore).toBe(91);
  });

  it("does not fall back to mock fixtures in production", async () => {
    await expect(
      new UnavailableApplicantDataSource().listForJob("dev-job-backend"),
    ).rejects.toThrow("not connected to a backend API");
  });
});
