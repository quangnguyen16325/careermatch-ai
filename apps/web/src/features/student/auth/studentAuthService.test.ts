import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loginStudent, registerStudent } from "./studentAuthService";
import { clearWorkspaceSession, getWorkspaceAccess } from "../../auth/workspaceSession";

const fetchMock = vi.fn();
const credentials = { email: " Student@Example.test ", password: "SyntheticPassword123!" };
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
function loginPayload(role = "STUDENT", status = "ACTIVE") {
  return { accessToken: "real-api-access-token", expiresIn: 900, tokenType: "Bearer",
    user: { id: "student-id", email: "student@example.test", role, status, emailVerified: "2026-11-25T00:00:00Z" } };
}
beforeEach(() => { clearWorkspaceSession(); fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { clearWorkspaceSession(); vi.unstubAllGlobals(); });

describe("real Student authentication integration", () => {
  it("uses the real login token for backend role verification and the shared session", async () => {
    fetchMock.mockResolvedValueOnce(json(loginPayload())).mockResolvedValueOnce(json({ role: "STUDENT" }));
    await expect(loginStudent(credentials)).resolves.toMatchObject({ accessToken: "real-api-access-token" });
    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/auth\/login$/), expect.objectContaining({
      body: JSON.stringify({ email: "student@example.test", password: credentials.password }), credentials: "include",
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/auth\/me$/), expect.objectContaining({
      headers: { Authorization: "Bearer real-api-access-token" },
    }));
    fetchMock.mockResolvedValueOnce(json({ role: "STUDENT" }));
    await expect(getWorkspaceAccess()).resolves.toMatchObject({ status: "authenticated", accessToken: "real-api-access-token" });
  });
  it("rejects invalid credentials instead of manufacturing a successful session", async () => {
    fetchMock.mockResolvedValueOnce(json({ code: "INVALID_CREDENTIALS" }, 401));
    await expect(loginStudent(credentials)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("logs out and rejects a different role before opening Student data", async () => {
    fetchMock.mockResolvedValueOnce(json(loginPayload("EMPLOYER"))).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(loginStudent(credentials)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/\/auth\/logout$/), expect.objectContaining({ method: "POST", credentials: "include" }));
  });
  it("does not accept an inactive account", async () => {
    fetchMock.mockResolvedValueOnce(json(loginPayload("STUDENT", "PENDING_VERIFICATION")));
    await expect(loginStudent(credentials)).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
  });
  it("rejects a backend session that cannot be verified", async () => {
    fetchMock.mockResolvedValueOnce(json(loginPayload())).mockResolvedValueOnce(json({}, 503));
    await expect(loginStudent(credentials)).rejects.toMatchObject({ code: "SESSION_UNAVAILABLE" });
  });
  it("creates the account then requests verification without inventing a user", async () => {
    fetchMock.mockResolvedValueOnce(json({ message: "Account created" }, 201))
      .mockResolvedValueOnce(json({ message: "Check your email" }, 202));
    await expect(registerStudent({ ...credentials, fullName: " Synthetic Student " })).resolves.toEqual({ verificationRequested: true });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/register$/), expect.objectContaining({
      body: JSON.stringify({ fullName: "Synthetic Student", email: "student@example.test", password: credentials.password, role: "STUDENT" }),
    }));
  });
  it("preserves account-creation success and exposes verification delivery failure", async () => {
    fetchMock.mockResolvedValueOnce(json({ id: "created" }, 201)).mockResolvedValueOnce(json({}, 503));
    await expect(registerStudent({ ...credentials, fullName: "Student" })).resolves.toEqual({ verificationRequested: false });
  });
});
