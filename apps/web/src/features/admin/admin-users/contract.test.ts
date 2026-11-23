import { describe, expect, it } from "vitest";
import { isAdminUserRecord, isAdminUsersPage, isAdminUserStatusUpdate } from "./contract";

const user = {
  id: "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
  email: "person@example.test",
  role: "EMPLOYER",
  status: "ACTIVE",
  emailVerified: true,
  createdAt: "2026-11-24T00:00:00.000Z",
  updatedAt: "2026-11-24T00:00:00.000Z",
  student: null,
  employer: { fullName: "Avery Nguyen", position: "Recruiter", company: null },
};

describe("Admin users API contract", () => {
  it("accepts the paginated list envelope returned by GET /admin/users", () => {
    expect(isAdminUsersPage({ items: [user], total: 1, page: 1, limit: 20, totalPages: 1 })).toBe(true);
  });

  it("accepts an empty page and the backend's minimum totalPages value", () => {
    expect(isAdminUsersPage({ items: [], total: 0, page: 1, limit: 20, totalPages: 1 })).toBe(true);
  });

  it("rejects malformed list metadata and unsupported account enums", () => {
    expect(isAdminUsersPage({ items: [user], total: -1, page: 1, limit: 20, totalPages: 1 })).toBe(false);
    expect(isAdminUserRecord({ ...user, status: "PENDING" })).toBe(false);
  });

  it("accepts only the status update response contract", () => {
    expect(isAdminUserStatusUpdate({ id: user.id, email: user.email, role: "EMPLOYER", status: "SUSPENDED", updatedAt: user.updatedAt })).toBe(true);
    expect(isAdminUserStatusUpdate({ id: user.id, status: "PENDING_VERIFICATION" })).toBe(false);
  });
});
