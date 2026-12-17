import { describe, expect, it } from "vitest";
import { isAdminUserDetails, isAdminUserRecord, isAdminUsersPage, isAdminUserStatusUpdate } from "./contract";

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

  it("accepts user details with audit history and rejects malformed history", () => {
    const detail = { ...user, auditLogs: [{ id: "log-1", actorId: "admin-1", action: "USER_STATUS_UPDATED", entity: "User", entityId: user.id, metadata: {}, createdAt: user.updatedAt }] };
    expect(isAdminUserDetails(detail)).toBe(true);
    expect(isAdminUserDetails({ ...detail, auditLogs: [{ id: "log-1" }] })).toBe(false);
  });

  it("accepts nullable actor and entity references returned by Prisma audit logs", () => {
    const detail = { ...user, auditLogs: [{ id: "log-2", actorId: null, action: "USER_STATUS_UPDATED", entity: "User", entityId: null, metadata: null, createdAt: user.updatedAt }] };
    expect(isAdminUserDetails(detail)).toBe(true);
  });

  it("accepts Prisma DateTime ISO string or null for emailVerified", () => {
    expect(isAdminUserRecord({ ...user, emailVerified: "2026-11-29T13:32:18.418Z" })).toBe(true);
    expect(isAdminUserRecord({ ...user, emailVerified: null })).toBe(true);
  });
});
