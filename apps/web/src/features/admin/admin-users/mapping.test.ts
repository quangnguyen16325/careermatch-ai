import { describe, expect, it } from "vitest";
import { mapAdminUserRecord } from "./mapping";
import type { AdminUserRecord } from "./types";

const base: AdminUserRecord = {
  id: "account-1", email: "person@example.test", role: "STUDENT", status: "ACTIVE",
  emailVerified: true, createdAt: "2026-11-24T09:30:00.000Z", updatedAt: "2026-11-24T09:30:00.000Z",
  student: { fullName: "Avery Nguyen", headline: null, location: "Hanoi" }, employer: null,
};

describe("mapAdminUserRecord", () => {
  it("maps student identity, status and location to the existing Admin list model", () => {
    expect(mapAdminUserRecord(base)).toEqual({
      id: "account-1", name: "Avery Nguyen", email: "person@example.test", role: "Student",
      registeredAt: "2026-11-24", status: "Active", location: "Hanoi",
    });
  });

  it("uses employer company name and pending-verification display status", () => {
    expect(mapAdminUserRecord({ ...base, role: "EMPLOYER", status: "PENDING_VERIFICATION", student: null,
      employer: { fullName: "Avery Nguyen", position: "Recruiter", company: { id: "company-1", name: "Northstar", website: null } },
    })).toMatchObject({ name: "Northstar", role: "Employer", status: "Pending", location: "Not provided" });
  });

  it("falls back to email for accounts without a profile", () => {
    expect(mapAdminUserRecord({ ...base, role: "ADMIN", student: null, employer: null }).name).toBe(base.email);
  });
});
