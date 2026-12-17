import { describe, expect, it } from "vitest";
import type { StudentApplication } from "./studentApplicationApi";
import { filterAndSortStudentApplications } from "./studentApplicationBoard";

function application(id: string, title: string, submittedAt: string, company = "Northwind"): StudentApplication {
  return {
    id, jobId: `job-${id}`, status: "SUBMITTED", submittedAt,
    job: { id: `job-${id}`, title, location: "Hanoi", company: { name: company } },
  };
}

describe("student application board filters", () => {
  const applications = [
    application("older", "Frontend Engineer", "2026-01-01T00:00:00Z"),
    application("newer", "Product Designer", "2026-02-01T00:00:00Z", "Contoso"),
  ];

  it("searches title, employer and location case-insensitively", () => {
    expect(filterAndSortStudentApplications(applications, "  CONTOSO ").map(({ id }) => id)).toEqual(["newer"]);
    expect(filterAndSortStudentApplications(applications, "hanoi")).toHaveLength(2);
    expect(filterAndSortStudentApplications(applications, "engineer").map(({ id }) => id)).toEqual(["older"]);
  });

  it("sorts newest activity first without mutating the source list", () => {
    expect(filterAndSortStudentApplications(applications, "").map(({ id }) => id)).toEqual(["newer", "older"]);
    expect(applications.map(({ id }) => id)).toEqual(["older", "newer"]);
  });

  it("returns an empty result for a non-matching query", () => {
    expect(filterAndSortStudentApplications(applications, "nonexistent")).toEqual([]);
  });
});
