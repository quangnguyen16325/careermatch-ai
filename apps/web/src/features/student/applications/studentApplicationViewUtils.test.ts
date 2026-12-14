import { describe, expect, it } from "vitest";

import type { StudentApplication } from "./studentApplicationApi";
import {
  filterAndSortStudentApplications,
  groupByApplicationLane,
} from "./studentApplicationViewUtils";

function application(
  id: string,
  status: StudentApplication["status"],
  submittedAt: string,
  title: string,
  company: string,
  location: string | null = null,
  interviews: StudentApplication["interviews"] = [],
): StudentApplication {
  return {
    id,
    jobId: "job-" + id,
    status,
    submittedAt,
    interviews,
    job: {
      id: "job-" + id,
      title,
      location,
      company: { name: company },
    },
  };
}

describe("student application view utilities", () => {
  it("searches title, company, location, and status and sorts newest first", () => {
    const older = application(
      "older",
      "SUBMITTED",
      "2026-01-01T00:00:00.000Z",
      "Backend Engineer",
      "Northwind",
      "Hanoi",
    );
    const newer = application(
      "newer",
      "DECLINED",
      "2026-02-01T00:00:00.000Z",
      "Product Analyst",
      "Contoso",
      "Da Nang",
    );

    expect(
      filterAndSortStudentApplications([older, newer], "  hAnOi "),
    ).toEqual([older]);
    expect(
      filterAndSortStudentApplications([older, newer], "backend engineer"),
    ).toEqual([older]);
    expect(
      filterAndSortStudentApplications([older, newer], "northwind"),
    ).toEqual([older]);
    expect(
      filterAndSortStudentApplications([older, newer], "declined"),
    ).toEqual([newer]);
    expect(filterAndSortStudentApplications([older, newer], "")).toEqual([
      newer,
      older,
    ]);
  });

  it("groups each application into one lane, using interview invitations", () => {
    const applications = [
      application("pending", "REVIEWING", "2026-01-01T00:00:00.000Z", "A", "A"),
      application(
        "interview",
        "SHORTLISTED",
        "2026-01-02T00:00:00.000Z",
        "B",
        "B",
        null,
        [
          {
            id: "interview-1",
            applicationId: "interview",
            scheduledAt: "2026-02-01T00:00:00.000Z",
            durationMin: 30,
            meetingUrl: null,
            location: null,
            status: "PROPOSED",
            notes: null,
            createdAt: "2026-01-02T00:00:00.000Z",
            updatedAt: "2026-01-02T00:00:00.000Z",
          },
        ],
      ),
      application(
        "completed",
        "ACCEPTED",
        "2026-01-03T00:00:00.000Z",
        "C",
        "C",
      ),
      application("declined", "REJECTED", "2026-01-04T00:00:00.000Z", "D", "D"),
    ];

    const grouped = groupByApplicationLane(applications);

    expect(grouped.pending.map(({ id }) => id)).toEqual(["pending"]);
    expect(grouped.interviews.map(({ id }) => id)).toEqual(["interview"]);
    expect(grouped.completed.map(({ id }) => id)).toEqual(["completed"]);
    expect(grouped.declined.map(({ id }) => id)).toEqual(["declined"]);
  });
});
