import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWorkspaceSession, getWorkspaceAccess, getWorkspaceAccessToken, resolveWorkspaceAccessToken, getWorkspaceSession, resolveWorkspaceSession } from "./workspaceSession";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}

describe("resolveWorkspaceSession", () => {
  beforeEach(() => {
    clearWorkspaceSession();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes the HttpOnly session and reads the current backend role", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "signed-access-token", tokenType: "Bearer", expiresIn: 900 }))
      .mockResolvedValueOnce(jsonResponse({ id: "user-1", role: "EMPLOYER", status: "ACTIVE" }));

    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "authenticated", role: "EMPLOYER" });
    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/auth\/refresh$/), expect.objectContaining({ credentials: "include", method: "POST" }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/auth\/me$/), expect.objectContaining({ headers: { Authorization: "Bearer signed-access-token" } }));
  });

  it("shares one refresh request between concurrent protected layouts", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "signed-access-token", tokenType: "Bearer", expiresIn: 900 }))
      .mockResolvedValueOnce(jsonResponse({ id: "user-1", role: "ADMIN", status: "ACTIVE" }));

    const sessions = await Promise.all([getWorkspaceSession(), getWorkspaceSession()]);

    expect(sessions).toEqual([
      { status: "authenticated", role: "ADMIN" },
      { status: "authenticated", role: "ADMIN" },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shares the rotating refresh between guards, company and job adapters", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "shared-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ role: "ADMIN" }));
    const [session, company, job, profile] = await Promise.all([
      getWorkspaceSession(), resolveWorkspaceAccessToken(), getWorkspaceAccessToken(), getWorkspaceAccess(),
    ]);
    expect(session).toEqual({ status: "authenticated", role: "ADMIN" });
    expect(company).toEqual({ status: "authenticated", accessToken: "shared-token" });
    expect(job).toBe("shared-token");
    expect(profile.status).toBe("authenticated");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reuses an unexpired bearer but revalidates current role, avoiding refresh quota exhaustion", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "cached-token", tokenType: "Bearer", expiresIn: 900 }))
      .mockResolvedValueOnce(jsonResponse({ role: "ADMIN" }))
      .mockResolvedValueOnce(jsonResponse({ role: "EMPLOYER" }));
    expect(await getWorkspaceSession()).toEqual({status:"authenticated",role:"ADMIN"});
    expect(await getWorkspaceSession()).toEqual({status:"authenticated",role:"EMPLOYER"});
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/auth/refresh"))).toHaveLength(1);
  });

  it("refreshes once when a cached access token is rejected as expired", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "expired-access", tokenType: "Bearer", expiresIn: 900 }))
      .mockResolvedValueOnce(jsonResponse({ role: "EMPLOYER" }))
      .mockResolvedValueOnce(jsonResponse({ code: "AUTHENTICATION_REQUIRED" }, 401))
      .mockResolvedValueOnce(jsonResponse({ accessToken: "renewed-access", tokenType: "Bearer", expiresIn: 900 }))
      .mockResolvedValueOnce(jsonResponse({ role: "EMPLOYER" }));

    await expect(getWorkspaceSession()).resolves.toEqual({ status: "authenticated", role: "EMPLOYER" });
    await expect(getWorkspaceSession()).resolves.toEqual({ status: "authenticated", role: "EMPLOYER" });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/auth/refresh"))).toHaveLength(2);
    expect(fetchMock.mock.calls.at(-1)?.[1]).toMatchObject({ headers: { Authorization: "Bearer renewed-access" } });
  });

  it("does not restore a session from an in-flight response after local logout", async () => {
    let finishMe!: (response: Response) => void;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "stale-access", tokenType: "Bearer", expiresIn: 900 }))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishMe = resolve; }));

    const pending = getWorkspaceSession();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    clearWorkspaceSession();
    finishMe(jsonResponse({ role: "ADMIN" }));

    await expect(pending).resolves.toEqual({ status: "unauthenticated" });
  });

  it("refreshes the session again after a previous verification has completed", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "first-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ id: "user-1", role: "EMPLOYER", status: "ACTIVE" }))
      .mockResolvedValueOnce(jsonResponse({ accessToken: "second-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ id: "user-1", role: "ADMIN", status: "ACTIVE" }));

    await expect(getWorkspaceSession()).resolves.toEqual({ status: "authenticated", role: "EMPLOYER" });
    await expect(getWorkspaceSession()).resolves.toEqual({ status: "authenticated", role: "ADMIN" });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("treats a missing or expired refresh session as unauthenticated", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ code: "INVALID_REFRESH_TOKEN" }, 401));

    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "unauthenticated" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports a backend permission failure without opening the workspace", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "signed-access-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ code: "FORBIDDEN" }, 403));

    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "forbidden" });
  });

  it("fails closed when either authentication endpoint returns a server error", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: "Unavailable" }, 503));
    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "signed-access-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ message: "Unavailable" }, 500));
    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "unavailable" });
  });

  it("fails closed when the API cannot be reached or returns malformed identity", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network unavailable"));
    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "unavailable" });

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ accessToken: "signed-access-token", tokenType: "Bearer" }))
      .mockResolvedValueOnce(jsonResponse({ id: "user-1", role: 12 }));
    await expect(resolveWorkspaceSession()).resolves.toEqual({ status: "unavailable" });
  });
});
