import { afterEach, describe, expect, it, vi } from "vitest";
import { getAdminJobs } from "./adminJobsApi";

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
});
