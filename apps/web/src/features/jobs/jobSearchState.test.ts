import { describe, expect, it } from "vitest";
import {
  EMPTY_JOB_SEARCH_FILTERS,
  jobSearchUrl,
  normalizeJobSearch,
  parseJobSearch,
  sameJobSearch,
  toJobSearchParams,
} from "./jobSearchState";

const categoryId = "a3f1c27e-58b6-4c7d-9a11-6f24b0c83d52";
const skillId = "b4e2d18f-63c7-4d8e-8b22-7a35c1d94e63";

describe("job search state", () => {
  it("trims keyword/location and serializes supported filters together", () => {
    const query = normalizeJobSearch(
      {
        ...EMPTY_JOB_SEARCH_FILTERS,
        search: "  backend engineer  ",
        location: "  Ho Chi Minh City ",
        workMode: "REMOTE",
        categoryId,
        skillIds: [skillId],
      },
      3,
    );

    expect(toJobSearchParams(query).toString()).toBe(
      `page=3&pageSize=9&search=backend+engineer&location=Ho+Chi+Minh+City&workMode=REMOTE&categoryId=${categoryId}&skillIds=${skillId}`,
    );
  });

  it("drops invalid filters and normalizes invalid or out-of-range pages", () => {
    const query = normalizeJobSearch(
      {
        ...EMPTY_JOB_SEARCH_FILTERS,
        workMode: "INVALID" as never,
        categoryId: "not-a-uuid",
        skillIds: [skillId, "bad-id", skillId],
      },
      0,
    );

    expect(query).toMatchObject({
      workMode: "",
      categoryId: "",
      skillIds: [skillId],
      page: 1,
    });
  });

  it("restores applied filters and page from a URL", () => {
    expect(
      parseJobSearch(
        `?search=backend&location=HCM&workMode=HYBRID&categoryId=${categoryId}&skillIds=${skillId}&page=2`,
      ),
    ).toMatchObject({
      search: "backend",
      location: "HCM",
      workMode: "HYBRID",
      categoryId,
      skillIds: [skillId],
      page: 2,
    });
  });

  it("creates Student and detail URLs without losing search state", () => {
    const query = normalizeJobSearch(
      { ...EMPTY_JOB_SEARCH_FILTERS, search: "backend", categoryId },
      2,
    );
    const url = new URL(jobSearchUrl(true, query, "job-1"), "http://local");

    expect(url.pathname).toBe("/student");
    expect(url.searchParams.get("section")).toBe("jobs");
    expect(url.searchParams.get("jobId")).toBe("job-1");
    expect(url.searchParams.get("search")).toBe("backend");
    expect(url.searchParams.get("categoryId")).toBe(categoryId);
    expect(url.searchParams.get("page")).toBe("2");
  });

  it("detects unchanged search criteria so they do not trigger another request", () => {
    const current = normalizeJobSearch(
      { ...EMPTY_JOB_SEARCH_FILTERS, search: "backend", skillIds: [skillId] },
    );
    expect(sameJobSearch(current, { ...current, skillIds: [...current.skillIds] })).toBe(true);
    expect(sameJobSearch(current, { ...current, page: 2 })).toBe(false);
  });
});
