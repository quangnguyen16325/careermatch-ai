import { describe, expect, it, vi } from "vitest";
import { publicJobsRequest } from "./publicJobsApi";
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
});
