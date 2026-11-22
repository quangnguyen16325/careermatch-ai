import { describe, expect, it } from "vitest";
import { developmentApplicantFixtures } from "./mockApplicantFixtures";
import { filterApplicants, paginateApplicants } from "./applicantListUtils";

const applicants = developmentApplicantFixtures[0].applicants;
const defaults = {
  query: "",
  status: "all" as const,
  scoreBand: "all" as const,
  sort: "newest" as const,
};

describe("applicant list filters and pagination", () => {
  it("combines case-insensitive candidate search with status and score filters", () => {
    expect(
      filterApplicants(applicants, {
        ...defaults,
        query: "LINH",
        status: "SUBMITTED",
        scoreBand: "high",
      }),
    ).toHaveLength(1);
  });

  it("keeps applicants without a score out of numeric bands and supports unavailable scores", () => {
    expect(
      filterApplicants(applicants, { ...defaults, scoreBand: "high" }).some(
        (item) => item.matchScore === null,
      ),
    ).toBe(false);
    expect(
      filterApplicants(applicants, { ...defaults, scoreBand: "unavailable" }),
    ).toHaveLength(1);
  });

  it("sorts by provided score without calculating one", () => {
    expect(
      filterApplicants(applicants, { ...defaults, sort: "score-desc" })[0]
        .matchScore,
    ).toBe(91);
  });

  it("clamps pagination to available pages and handles empty results", () => {
    expect(paginateApplicants(applicants, 9, 2)).toMatchObject({
      page: 2,
      pageCount: 2,
      total: 3,
    });
    expect(paginateApplicants([], 4, 2)).toMatchObject({
      items: [],
      page: 1,
      pageCount: 1,
      total: 0,
    });
  });
});
