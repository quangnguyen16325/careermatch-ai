import { afterEach, describe, expect, it, vi } from "vitest";
import { listRecruitmentApplicationsPage } from "./recruitmentApi";

vi.mock("../auth/workspaceSession", () => ({
  getWorkspaceAccessToken: vi.fn().mockResolvedValue("memory-token"),
}));

afterEach(() => vi.unstubAllGlobals());

const validPage = {
  data: [
    {
      id: "application-1",
      jobId: "job-1",
      status: "SUBMITTED",
      submittedAt: "2026-11-24T00:00:00.000Z",
      student: { fullName: "Ada Lovelace", user: { email: "ada@example.test" } },
      job: { id: "job-1", title: "Engineer" },
    },
  ],
  meta: { total: 1, page: 2, pageSize: 10, totalPages: 2 },
};

describe("Recruitment API applicant-list contract", () => {
  it("requests the paginated endpoint with normalized server filters and bearer auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(validPage), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await listRecruitmentApplicationsPage({
      jobId: "job-1",
      page: 2,
      pageSize: 10,
      search: "  ada  ",
      status: "SUBMITTED",
    });

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(requestUrl).toMatch(
      /\/api\/v1\/applications\?jobId=job-1&page=2&pageSize=10&search=ada&status=SUBMITTED$/,
    );
    expect(requestInit).toEqual(
      expect.objectContaining({
        method: "GET",
        cache: "no-store",
        headers: { Authorization: "Bearer memory-token" },
      }),
    );
    expect(result).toEqual(validPage);
  });

  it("rejects malformed pagination metadata instead of trusting the payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ...validPage, meta: { page: 0 } }), {
          status: 200,
        }),
      ),
    );

    await expect(
      listRecruitmentApplicationsPage({ jobId: "job-1" }),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("preserves API authorization errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "FORBIDDEN" }), { status: 403 }),
      ),
    );

    await expect(
      listRecruitmentApplicationsPage({ jobId: "job-1" }),
    ).rejects.toMatchObject({
      name: "RecruitmentApiError",
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it.each([400, 401, 403, 404, 500])(
    "preserves HTTP status %i for UI error handling",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ code: "REQUEST_FAILED" }), { status }),
        ),
      );

    await expect(
      listRecruitmentApplicationsPage({ jobId: "job-1" }),
    ).rejects.toMatchObject({ status, code: "REQUEST_FAILED" });
    },
  );

  it("reports connection failures without pretending the list loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    await expect(
      listRecruitmentApplicationsPage({ jobId: "job-1" }),
    ).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("forwards request cancellation to fetch", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(validPage), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await listRecruitmentApplicationsPage(
      { jobId: "job-1" },
      controller.signal,
    );

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      signal: controller.signal,
    });
  });
});
