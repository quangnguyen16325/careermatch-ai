import { describe, expect, it } from "vitest";
import { isAdminReportRecord, isAdminReportsPage } from "./reportContract";

const report = {
  id: "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reporterId: "b8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  targetType: "JOB",
  targetId: "c8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reason: "Misleading role details",
  status: "OPEN",
  createdAt: "2026-11-24T12:00:00.000Z",
  resolvedAt: null,
};

describe("Admin reports API response contract", () => {
  it("accepts a report with a nullable resolvedAt", () => {
    expect(isAdminReportRecord(report)).toBe(true);
  });

  it.each([
    { ...report, id: "bad-id" },
    { ...report, reporterId: undefined },
    { ...report, targetType: "ACCOUNT" },
    { ...report, status: "PENDING" },
    { ...report, createdAt: "not-a-date" },
    { ...report, resolvedAt: 42 },
  ])("rejects a malformed report response", (invalid) => {
    expect(isAdminReportRecord(invalid)).toBe(false);
  });

  it("accepts the paginated backend response envelope", () => {
    expect(isAdminReportsPage({ items: [report], total: 1, page: 1, limit: 20, totalPages: 1 })).toBe(true);
    expect(isAdminReportsPage({ items: [], total: 0, page: 1, limit: 20, totalPages: 1 })).toBe(true);
  });

  it("rejects inconsistent pagination fields and invalid list items", () => {
    expect(isAdminReportsPage({ items: [report], total: -1, page: 1, limit: 20, totalPages: 1 })).toBe(false);
    expect(isAdminReportsPage({ items: [{ ...report, status: "UNKNOWN" }], total: 1, page: 1, limit: 20, totalPages: 1 })).toBe(false);
  });
});
