import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/apiClient";
import { getJobRecommendations } from "./recommendationsApi";

vi.mock("../../shared/api/apiClient", () => ({
  apiClient: { get: vi.fn() },
}));

function recommendation(id: string, score: number, rank: number) {
  return {
    id,
    title: `Engineer ${id}`,
    description: "Build useful products.",
    location: "Hanoi",
    workMode: "HYBRID",
    publishedAt: "2026-01-01T00:00:00.000Z",
    company: { name: "Example Co", location: "Hanoi" },
    category: { id: "category-1", name: "Engineering" },
    skills: [
      {
        skill: { id: "skill-python", name: "Python" },
        required: true,
      },
    ],
    rank,
    match: {
      calculationStatus: "COMPLETED",
      requirementsSource: "STRUCTURED",
      errorCode: null,
      score,
      skillScore: score,
      semanticScore: null,
      matchedSkills: ["Python"],
      missingSkills: ["Docker"],
      explanation: "Matched 1 of 2 required skills.",
      engineVersion: "rule-based-v1",
      advisoryOnly: true,
    },
  };
}

describe("job recommendations API", () => {
  afterEach(() => vi.clearAllMocks());

  it("validates the response and displays jobs in descending score order", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [
        recommendation("job-lower", 50, 1),
        recommendation("job-higher", 90, 2),
      ],
      meta: { page: 1, pageSize: 9, total: 2, totalPages: 1 },
      profileStatus: "READY",
    });

    const result = await getJobRecommendations(1, 9);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/students/me/recommendations?page=1&pageSize=9",
      { signal: undefined },
    );
    expect(result.data.map(({ id, rank }) => ({ id, rank }))).toEqual([
      { id: "job-higher", rank: 1 },
      { id: "job-lower", rank: 2 },
    ]);
  });

  it("rejects duplicated jobs and non-advisory match data", async () => {
    const duplicate = recommendation("job-1", 90, 1);
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [duplicate, duplicate],
      meta: { page: 1, pageSize: 9, total: 2, totalPages: 1 },
      profileStatus: "READY",
    });

    await expect(getJobRecommendations(1, 9)).rejects.toThrow(
      "Recommendation data was invalid",
    );

    vi.mocked(apiClient.get).mockResolvedValue({
      data: [
        {
          ...recommendation("job-1", 90, 1),
          match: {
            ...recommendation("job-1", 90, 1).match,
            advisoryOnly: false,
          },
        },
      ],
      meta: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
      profileStatus: "READY",
    });
    await expect(getJobRecommendations(1, 9)).rejects.toThrow(
      "Recommendation data was invalid",
    );
  });

  it("preserves unavailable matches without coercing them to zero", async () => {
    const unavailable = {
      ...recommendation("job-unavailable", 0, 1),
      match: {
        ...recommendation("job-unavailable", 0, 1).match,
        calculationStatus: "UNAVAILABLE",
        requirementsSource: "NONE",
        errorCode: "JOB_REQUIREMENTS_MISSING",
        score: null,
        skillScore: null,
        matchedSkills: [],
        missingSkills: [],
      },
    };
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [unavailable],
      meta: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
      profileStatus: "READY",
    });

    const result = await getJobRecommendations(1, 9);
    expect(result.data[0].match.score).toBeNull();
    expect(result.data[0].match.calculationStatus).toBe("UNAVAILABLE");
  });
});
