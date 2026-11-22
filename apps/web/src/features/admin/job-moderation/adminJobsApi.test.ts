import { afterEach, describe, expect, it, vi } from "vitest";
import { getAdminJobs, moderateAdminJob } from "./adminJobsApi";

const getWorkspaceAccessToken = vi.hoisted(() => vi.fn());
vi.mock("../../auth/workspaceSession", () => ({ getWorkspaceAccessToken }));

describe("getAdminJobs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    getWorkspaceAccessToken.mockReset();
  });

  it("requests the paginated Admin job list with the session bearer token", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const payload = {
      data: [],
      meta: { total: 0, page: 2, pageSize: 10, totalPages: 0 },
    };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify(payload), { status: 200 }),
      );

    await expect(
      getAdminJobs({
        page: 2,
        pageSize: 10,
        search: " Acme ",
        status: "PENDING_APPROVAL",
      }),
    ).resolves.toEqual(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/api\/v1\/admin\/jobs\?page=2&pageSize=10&search=\+Acme\+&status=PENDING_APPROVAL$/,
      ),
      expect.objectContaining({
        headers: { Authorization: "Bearer session-token" },
      }),
    );
  });

  it("rejects unauthenticated access without making an API request", async () => {
    getWorkspaceAccessToken.mockResolvedValue(null);
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(getAdminJobs({ page: 1 })).rejects.toMatchObject({
      status: 401,
      code: "AUTHENTICATION_REQUIRED",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces the backend status and code for a failed request", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ code: "FORBIDDEN", message: "Forbidden" }),
        {
          status: 403,
        },
      ),
    );

    await expect(getAdminJobs({ page: 1 })).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it.each([
    [400, "INVALID_STATE_TRANSITION"],
    [401, "AUTHENTICATION_REQUIRED"],
    [403, "FORBIDDEN"],
    [404, "JOB_NOT_FOUND"],
  ])(
    "preserves the backend moderation error for HTTP %i",
    async (status, code) => {
      getWorkspaceAccessToken.mockResolvedValue("session-token");
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify({ code, message: "Request rejected" }), {
          status,
        }),
      );

      await expect(getAdminJobs({ page: 1 })).rejects.toMatchObject({
        status,
        code,
      });
    },
  );

  it("surfaces a server error without requiring an undocumented error code", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Service unavailable" }), {
        status: 500,
      }),
    );

    await expect(getAdminJobs({ page: 1 })).rejects.toMatchObject({
      status: 500,
    });
  });

  it("rejects malformed list responses rather than treating them as an empty queue", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );

    await expect(getAdminJobs({ page: 1 })).rejects.toMatchObject({
      status: 200,
      message: "The job list response was invalid.",
    });
  });

  it("omits optional rejection reason for approve/close decisions", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "job-1", status: "PUBLISHED" }), {
        status: 200,
      }),
    );

    await moderateAdminJob("job-1", "PUBLISHED");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ status: "PUBLISHED" }),
      }),
    );
  });

  it("surfaces a stale-state moderation response without returning success", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "INVALID_STATE_TRANSITION",
          message: "Job status has changed since the moderation decision",
        }),
        { status: 400 },
      ),
    );

    await expect(moderateAdminJob("job-1", "PUBLISHED")).rejects.toMatchObject({
      status: 400,
      code: "INVALID_STATE_TRANSITION",
    });
  });

  it("sends a rejection with the normalized reason and returns the server record", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const updated = { id: "job-1", status: "REJECTED" };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify(updated), { status: 200 }),
      );

    await expect(
      moderateAdminJob("job-1", "REJECTED", "  Missing salary range  "),
    ).resolves.toMatchObject(updated);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/jobs\/job-1\/moderate$/),
      expect.objectContaining({
        method: "PATCH",
        headers: expect.objectContaining({
          Authorization: "Bearer session-token",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          status: "REJECTED",
          reason: "Missing salary range",
        }),
      }),
    );
  });

  it("does not send a rejected decision when the reason is invalid", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(
      moderateAdminJob("job-1", "REJECTED", "short"),
    ).rejects.toMatchObject({
      status: 400,
      code: "REJECTION_REASON_REQUIRED",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marks an interrupted mutation as an unknown outcome without retrying", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("network unavailable"));

    await expect(moderateAdminJob("job-1", "PUBLISHED")).rejects.toMatchObject({
      status: 0,
      outcomeUnknown: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("passes the latest-list abort signal to fetch", async () => {
    getWorkspaceAccessToken.mockResolvedValue("session-token");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [],
          meta: { total: 0, page: 1, pageSize: 20, totalPages: 0 },
        }),
        { status: 200 },
      ),
    );
    const controller = new AbortController();

    await getAdminJobs({ page: 1 }, controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal: controller.signal }),
    );
  });
});
