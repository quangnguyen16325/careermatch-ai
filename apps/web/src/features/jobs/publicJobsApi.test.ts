import { describe, expect, it, vi } from "vitest";
import { publicJobFiltersRequest, publicJobsRequest } from "./publicJobsApi";
describe("public job discovery", () => {
  it("loads published jobs without requiring a Student session or bearer", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: [], meta: { total: 0 } }), {
          status: 200,
        }),
      );
    const controller = new AbortController();
    await expect(
      publicJobsRequest("?search=backend", controller.signal, fetcher),
    ).resolves.toMatchObject({ data: [] });
    expect(fetcher.mock.calls[0][1]).toEqual({
      cache: "no-store",
      signal: controller.signal,
    });
  });
  it("does not expose an upstream HTML/error body in the interface", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("private-storage-key", { status: 500 }));
    await expect(publicJobsRequest("", undefined, fetcher)).rejects.toThrow(
      "Jobs could not be loaded",
    );
  });

  it("loads supported category and skill filters from the public catalog endpoints", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "category-1", name: "Engineering" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "skill-1", name: "TypeScript" }]), { status: 200 }));

    await expect(publicJobFiltersRequest(undefined, fetcher)).resolves.toEqual({
      categories: [{ id: "category-1", name: "Engineering" }],
      skills: [{ id: "skill-1", name: "TypeScript" }],
    });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      expect.stringMatching(/\/categories$/),
      expect.stringMatching(/\/skills\?limit=100$/),
    ]);
    expect(fetcher.mock.calls.every(([, options]) => options?.credentials === undefined)).toBe(true);
  });

  it("keeps the job-search error message for list request failures", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 }));
    await expect(publicJobsRequest("?page=1", undefined, fetcher)).rejects.toThrow(
      "Jobs could not be loaded",
    );
  });
});
