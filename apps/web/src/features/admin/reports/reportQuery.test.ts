import { describe, expect, it } from "vitest";
import { toAdminReportsQuery } from "./reportQuery";

describe("report list query mapping", () => {
  it("maps selected UI filters to supported server query fields", () => {
    expect(toAdminReportsQuery({ page: 3, limit: 20, status: "Reviewing", targetType: "COMPANY" })).toEqual({
      page: 3, limit: 20, status: "REVIEWING", targetType: "COMPANY",
    });
  });

  it("omits unselected filters instead of sending UI placeholders", () => {
    expect(toAdminReportsQuery({ page: 1, limit: 20, status: "All statuses", targetType: "All types" })).toEqual({
      page: 1, limit: 20,
    });
  });
});
