import { describe, expect, it } from "vitest";
import {
  normalizeApplicantApiQuery,
  serializeApplicantApiQuery,
} from "./applicantQuery";

describe("applicant API query", () => {
  it("trims search and omits empty search and all-status filters", () => {
    expect(
      serializeApplicantApiQuery({
        jobId: " job-1 ",
        search: "  Ada Lovelace  ",
        status: "all",
      }).toString(),
    ).toBe("jobId=job-1&page=1&pageSize=10&search=Ada+Lovelace");
  });

  it("serializes the supported server status and paging filters", () => {
    expect(
      serializeApplicantApiQuery({
        jobId: "job-1",
        page: 3,
        pageSize: 25,
        search: "ada",
        status: "REVIEWING",
      }).toString(),
    ).toBe(
      "jobId=job-1&page=3&pageSize=25&search=ada&status=REVIEWING",
    );
  });

  it("uses safe defaults and the backend maximum page size", () => {
    expect(
      normalizeApplicantApiQuery({
        jobId: "job-1",
        page: 0,
        pageSize: 500,
      }),
    ).toEqual({ jobId: "job-1", page: 1, pageSize: 50 });
  });

  it("rejects search text beyond the backend DTO limit", () => {
    expect(() =>
      normalizeApplicantApiQuery({ jobId: "job-1", search: "a".repeat(101) }),
    ).toThrow(RangeError);
  });
});
