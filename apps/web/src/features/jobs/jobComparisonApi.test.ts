import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/apiClient";
import {
  compareJobs,
  requestJobComparisonAiAdvice,
} from "./jobComparisonApi";

describe("jobComparisonApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("posts jobIds to /students/me/jobs/compare and parses response", async () => {
    const spy = vi.spyOn(apiClient, "post").mockResolvedValue({
      profileStatus: "READY",
      hasCareerGoal: true,
      jobs: [
        {
          id: "job-1",
          title: "Backend Intern",
          description: "Build NestJS APIs",
          location: "Da Nang",
          workMode: "HYBRID",
          employmentType: "INTERNSHIP",
          salary: "10M VND",
          experienceLevel: "INTERN",
          requirements: "TypeScript",
          benefits: "Mentorship",
          publishedAt: "2026-12-01T00:00:00.000Z",
          company: {
            id: "company-1",
            name: "Acme Cloud",
            location: "Da Nang",
            industry: "Software",
            logoUrl: null,
            verificationStatus: "VERIFIED",
          },
          category: { id: "cat-1", name: "Backend" },
          skills: [
            { skill: { id: "s-1", name: "TypeScript" }, required: true },
          ],
          match: {
            calculationStatus: "COMPLETED",
            requirementsSource: "STRUCTURED",
            errorCode: null,
            score: 88,
            skillScore: 90,
            semanticScore: 84,
            matchedSkills: ["TypeScript"],
            missingSkills: [],
            explanation: "Strong match.",
            engineVersion: "hybrid-v1",
            advisoryOnly: true,
          },
          isSaved: true,
        },
      ],
    });

    const data = await compareJobs(["job-1", "job-2"]);
    expect(spy).toHaveBeenCalledWith(
      "/students/me/jobs/compare",
      { jobIds: ["job-1", "job-2"] },
      { signal: undefined },
    );
    expect(data.profileStatus).toBe("READY");
    expect(data.jobs[0]?.salary).toBe("10M VND");
    expect(data.jobs[0]?.match?.score).toBe(88);
  });

  it("posts consent and locale to /students/me/jobs/compare/ai-advice", async () => {
    const spy = vi.spyOn(apiClient, "post").mockResolvedValue({
      summary: "Backend Intern fits your career goal best.",
      recommendedOrder: [
        { jobId: "job-1", rank: 1, reason: "Highest skill overlap." },
        { jobId: "job-2", rank: 2, reason: "Good backup option." },
      ],
      jobAnalyses: [
        {
          jobId: "job-1",
          pros: ["Clear salary"],
          cons: ["Hybrid schedule"],
          careerGoalAlignment: "Strong backend alignment.",
        },
        {
          jobId: "job-2",
          pros: ["Remote"],
          cons: ["Missing React"],
          careerGoalAlignment: "Moderate alignment.",
        },
      ],
      decisionTip: "Apply to Backend Intern first.",
      provider: "mock",
      model: "mock-advisor-v1",
      advisoryOnly: true,
    });

    const advice = await requestJobComparisonAiAdvice(
      ["job-1", "job-2"],
      true,
      "vi",
    );
    expect(spy).toHaveBeenCalledWith(
      "/students/me/jobs/compare/ai-advice",
      {
        jobIds: ["job-1", "job-2"],
        consentToExternalProcessing: true,
        locale: "vi",
      },
    );
    expect(advice.advisoryOnly).toBe(true);
    expect(advice.recommendedOrder[0]?.jobId).toBe("job-1");
  });

  it("rejects malformed AI advice payload", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({
      summary: "",
      advisoryOnly: false,
    });

    await expect(
      requestJobComparisonAiAdvice(["job-1", "job-2"], false, "en"),
    ).rejects.toThrow("AI job comparison advice was invalid");
  });
});
