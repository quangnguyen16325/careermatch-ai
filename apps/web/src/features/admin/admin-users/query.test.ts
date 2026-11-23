import { describe, expect, it } from "vitest";
import { toAdminUsersQuery } from "./query";

describe("toAdminUsersQuery", () => {
  const defaults = { page: 1, limit: 20, role: "All roles" as const, status: "All statuses" as const, search: "" };

  it("omits unselected filters and blank search", () => {
    expect(toAdminUsersQuery(defaults)).toEqual({ page: 1, limit: 20 });
  });

  it("serializes exact backend enum values and trimmed search", () => {
    expect(toAdminUsersQuery({ ...defaults, page: 3, role: "Employer", status: "Pending", search: " Avery " }))
      .toEqual({ page: 3, limit: 20, role: "EMPLOYER", status: "PENDING_VERIFICATION", search: "Avery" });
  });

  it("caps the limit and normalizes invalid page values", () => {
    expect(toAdminUsersQuery({ ...defaults, page: 0, limit: 200 })).toEqual({ page: 1, limit: 100 });
  });
});
