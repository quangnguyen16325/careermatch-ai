import { describe, expect, it } from "vitest";
import { mapAdminReport } from "./reportMapping";

const record = {
  id: "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reporterId: "b8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  targetType: "COMPANY" as const,
  targetId: "c8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  reason: "Impersonation concern",
  status: "REVIEWING" as const,
  createdAt: "2026-11-24T12:00:00.000Z",
  resolvedAt: null,
};

describe("Admin report API mapping", () => {
  it("maps only backend fields and preserves API target/status values", () => {
    expect(mapAdminReport(record)).toEqual({
      id: record.id,
      reporter: record.reporterId,
      reporterEmail: "",
      targetType: "Company",
      targetLabel: record.targetId,
      reason: record.reason,
      details: "",
      submittedAt: record.createdAt,
      status: "Reviewing",
      history: [],
    });
  });

  it("maps user reports distinctly from company reports", () => {
    expect(mapAdminReport({ ...record, targetType: "USER" }).targetType).toBe("User");
  });
});
