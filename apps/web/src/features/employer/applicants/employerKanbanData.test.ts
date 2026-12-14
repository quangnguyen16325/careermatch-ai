import { describe, expect, it, vi } from "vitest";
import type { ApplicantDataSource } from "./applicantDataSource";
import { EMPLOYER_LANE_ORDER, loadEmployerKanbanLane } from "./employerKanbanData";

describe("employer Kanban lane loading", () => {
  it("uses one supported status-filtered page per lane", async () => {
    const listForJob = vi.fn().mockResolvedValue({
      job: { id: "job-1", title: "Engineer" },
      applicants: [],
      pagination: { total: 17, page: 2, pageSize: 8, totalPages: 3 },
    });
    const source: ApplicantDataSource = { listForJob };
    const signal = new AbortController().signal;

    await expect(loadEmployerKanbanLane(source, "job-1", "REVIEWING", 2, 8, "Ada", signal)).resolves.toMatchObject({
      pagination: { total: 17, page: 2, totalPages: 3 },
    });
    expect(listForJob).toHaveBeenCalledWith("job-1", { status: "REVIEWING", page: 2, pageSize: 8, search: "Ada" }, signal);
  });

  it("covers only the backend application statuses", () => {
    expect(EMPLOYER_LANE_ORDER).toEqual([
      "SUBMITTED", "REVIEWING", "SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED", "WITHDRAWN",
    ]);
    expect(EMPLOYER_LANE_ORDER).not.toContain("SAVED");
  });
});
