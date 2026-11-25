import { describe, expect, it, vi } from "vitest";
import { apiClient } from "../../../shared/api";
import { replaceMySkills, searchSkills } from "./studentApi";

vi.mock("../../../shared/api", () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

describe("student profile skill API", () => {
  it("searches the catalog with encoded search and limit parameters", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce([]);

    await searchSkills("React & TypeScript", 20);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/skills?search=React+%26+TypeScript&limit=20",
    );
  });

  it("replaces the complete skill list with the expected version and allowed fields", async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({});
    const payload = {
      expectedVersion: 7,
      skills: [{ skillId: "10000000-0000-4000-8000-000000000001", level: 3 }],
    };

    await replaceMySkills(payload);

    expect(apiClient.put).toHaveBeenCalledWith("/students/me/skills", payload);
    expect(JSON.stringify(vi.mocked(apiClient.put).mock.calls[0])).not.toContain("source");
    expect(JSON.stringify(vi.mocked(apiClient.put).mock.calls[0])).not.toContain("name");
  });
});
