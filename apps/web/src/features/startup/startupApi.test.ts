import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/apiClient";
import {
  createStartupJoinRequest,
  downloadStartupRequestCv,
  exploreStartupProjects,
  requestStartupAiFit,
  updateStartupProject,
} from "./startupApi";

describe("startupApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads a founder's CV through the authenticated blob client", async () => {
    const blob = new Blob(["cv"], { type: "application/pdf" });
    const spy = vi.spyOn(apiClient, "getBlob").mockResolvedValue(blob);
    await expect(downloadStartupRequestCv("request/id")).resolves.toBe(blob);
    expect(spy).toHaveBeenCalledWith("/startups/requests/request%2Fid/cv/download");
  });

  it("sends only supported project fields to the update endpoint", async () => {
    const payload = { title: "Campus Hub", tagline: "Build together", description: "A student collaboration project.", stage: "MVP" as const, contactChannel: "" };
    const spy = vi.spyOn(apiClient, "patch").mockResolvedValue({});
    await updateStartupProject("project/id", payload);
    expect(spy).toHaveBeenCalledWith("/startups/projects/project%2Fid", payload);
  });

  it("queries /startups/projects with stage and search parameters", async () => {
    const spy = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, pageSize: 12, totalPages: 0 },
    });

    await exploreStartupProjects({ search: "EdTech", stage: "MVP", page: 2 });
    expect(spy).toHaveBeenCalledWith(
      "/startups/projects?search=EdTech&stage=MVP&page=2&pageSize=12",
    );
  });

  it("posts CV attachment when creating a startup join request", async () => {
    const spy = vi.spyOn(apiClient, "post").mockResolvedValue({ id: "req-1" });
    await createStartupJoinRequest("proj-1", {
      roleId: "role-1",
      cvId: "cv-1",
      message: "Happy to build backend!",
    });
    expect(spy).toHaveBeenCalledWith("/startups/projects/proj-1/requests", {
      roleId: "role-1",
      cvId: "cv-1",
      message: "Happy to build backend!",
    });
  });

  it("posts consent and locale to /startups/requests/:id/ai-fit", async () => {
    const spy = vi.spyOn(apiClient, "post").mockResolvedValue({
      summary: "Great fit",
      teamValueAdd: ["NestJS"],
      risksAndGaps: ["Time zone"],
      interviewQuestions: ["Hours?", "Past projects?"],
      provider: "mock",
      model: "mock-advisor-v1",
      advisoryOnly: true,
    });

    const res = await requestStartupAiFit("req-1", true, "vi");
    expect(spy).toHaveBeenCalledWith("/startups/requests/req-1/ai-fit", {
      consentToExternalProcessing: true,
      locale: "vi",
    });
    expect(res.advisoryOnly).toBe(true);
  });
});
