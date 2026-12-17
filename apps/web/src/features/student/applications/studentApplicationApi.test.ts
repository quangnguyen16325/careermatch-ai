import { beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "../../../shared/api";
import {
  approveRejectionImprovement,
  applyForJob,
  canWithdrawApplication,
  completeRejectionImprovement,
  generateRejectionImprovement,
  getMyApplications,
  getRejectionAnalysis,
  getRejectionImprovements,
  updateRejectionImprovementDraft,
  withdrawApplication,
} from "./studentApplicationApi";
vi.mock("../../../shared/api", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
const application = {
  id: "application-1",
  jobId: "job-1",
  status: "SUBMITTED" as const,
  submittedAt: "2026-11-26T00:00:00Z",
  job: {
    id: "job-1",
    title: "Synthetic role",
    location: null,
    company: { name: "Synthetic company" },
  },
};
beforeEach(() => vi.clearAllMocks());
it("accepts only server-confirmed apply/withdraw states for the requested job", async () => {
  vi.mocked(apiClient.post)
    .mockResolvedValueOnce(application)
    .mockResolvedValueOnce({ ...application, status: "WITHDRAWN" });
  await expect(applyForJob("job-1")).resolves.toEqual(application);
  await expect(withdrawApplication(application)).resolves.toMatchObject({
    status: "WITHDRAWN",
  });
  expect(apiClient.post).toHaveBeenNthCalledWith(1, "/jobs/job-1/apply", {});
  expect(apiClient.post).toHaveBeenNthCalledWith(
    2,
    "/applications/application-1/withdraw",
    {},
  );
});
it("sends optional cvId and coverLetter when attaching a CV to an application", async () => {
  const attached = {
    ...application,
    cv: {
      id: "cv-1",
      originalName: "resume.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      createdAt: "2026-11-26T00:00:00Z",
    },
    coverLetter: "Hello team",
  };
  vi.mocked(apiClient.post).mockResolvedValueOnce(attached);
  await expect(
    applyForJob("job-1", { cvId: "cv-1", coverLetter: "Hello team" }),
  ).resolves.toEqual(attached);
  expect(apiClient.post).toHaveBeenCalledWith("/jobs/job-1/apply", {
    cvId: "cv-1",
    coverLetter: "Hello team",
  });
});
it("rejects a mismatched job or unconfirmed mutation state", async () => {
  vi.mocked(apiClient.post)
    .mockResolvedValueOnce({ ...application, jobId: "other" })
    .mockResolvedValueOnce(application);
  await expect(applyForJob("job-1")).rejects.toThrow("unexpected status");
  await expect(withdrawApplication(application)).rejects.toThrow(
    "unexpected status",
  );
});
it("rejects malformed pagination and duplicate job applications", async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({
    data: [],
    meta: { total: 1, page: 2, pageSize: 50, totalPages: 1 },
  });
  await expect(getMyApplications()).rejects.toThrow("pagination");
  vi.mocked(apiClient.get).mockResolvedValueOnce({
    data: [application, { ...application, id: "other" }],
    meta: { total: 2, page: 1, pageSize: 50, totalPages: 1 },
  });
  await expect(getMyApplications()).rejects.toThrow("duplicate records");
});
it("loads every server page and preserves confirmed terminal statuses", async () => {
  const first = Array.from({ length: 50 }, (_, i) => ({
    ...application,
    id: `a-${i}`,
    jobId: `j-${i}`,
    status: "WITHDRAWN",
  }));
  vi.mocked(apiClient.get)
    .mockResolvedValueOnce({
      data: first,
      meta: { total: 51, page: 1, pageSize: 50, totalPages: 2 },
    })
    .mockResolvedValueOnce({
      data: [application],
      meta: { total: 51, page: 2, pageSize: 50, totalPages: 2 },
    });
  expect(await getMyApplications()).toHaveLength(51);
});
it("only offers withdrawal in backend-supported nonterminal states", () => {
  for (const state of ["SUBMITTED", "REVIEWING", "SHORTLISTED"] as const)
    expect(canWithdrawApplication(state)).toBe(true);
  for (const state of [
    "INTERVIEW",
    "ACCEPTED",
    "REJECTED",
    "WITHDRAWN",
  ] as const)
    expect(canWithdrawApplication(state)).toBe(false);
});

it("uses the owned rejection-improvement API for versioned draft lifecycle", async () => {
  const version = {
    id: "draft-1",
    taskId: "task-1",
    version: 1,
    content: { content: "Draft" },
    editedContent: null,
    status: "PREVIEW_READY",
    approvedAt: null,
    completedAt: null,
    createdAt: "2026-12-15T00:00:00Z",
  };
  vi.mocked(apiClient.get).mockResolvedValueOnce([
    {
      id: "task-1",
      analysisId: "analysis-1",
      taskKey: "COVER_LETTER",
      type: "COVER_LETTER",
      status: "PREVIEW_READY",
      generationVersion: 1,
      currentVersion: 1,
      errorCode: null,
      versions: [version],
    },
  ]);
  vi.mocked(apiClient.post)
    .mockResolvedValueOnce(version)
    .mockResolvedValueOnce(version)
    .mockResolvedValueOnce(version);
  vi.mocked(apiClient.patch).mockResolvedValueOnce({
    ...version,
    editedContent: { content: "Edited" },
  });

  await expect(getRejectionImprovements("application-1")).resolves.toHaveLength(
    1,
  );
  await expect(
    generateRejectionImprovement("application-1", "COVER_LETTER"),
  ).resolves.toEqual(version);
  await updateRejectionImprovementDraft("application-1", "COVER_LETTER", 1, {
    content: "Edited",
  });
  await approveRejectionImprovement("application-1", "COVER_LETTER", 1);
  await completeRejectionImprovement("application-1", "COVER_LETTER", 1);

  expect(apiClient.post).toHaveBeenNthCalledWith(
    1,
    "/applications/application-1/rejection-improvements/COVER_LETTER/generate",
    {},
  );
  expect(apiClient.patch).toHaveBeenCalledWith(
    "/applications/application-1/rejection-improvements/COVER_LETTER/versions/1",
    { content: { content: "Edited" } },
  );
  expect(apiClient.post).toHaveBeenNthCalledWith(
    2,
    "/applications/application-1/rejection-improvements/COVER_LETTER/versions/1/approve",
    {},
  );
  expect(apiClient.post).toHaveBeenNthCalledWith(
    3,
    "/applications/application-1/rejection-improvements/COVER_LETTER/versions/1/complete",
    {},
  );
});

it("uses applicationId rather than jobId for rejection analysis and every preview type", async () => {
  const applicationId = "application-id";
  const jobId = "job-id";
  const generatedVersion = {
    id: "version-1",
    taskId: "task-1",
    version: 1,
    content: { content: "Generated draft" },
    editedContent: null,
    status: "PREVIEW_READY",
    approvedAt: null,
    completedAt: null,
    createdAt: "2026-12-15T00:00:00Z",
  };
  vi.mocked(apiClient.get).mockResolvedValueOnce({ id: "analysis-1" });
  vi.mocked(apiClient.post)
    .mockResolvedValueOnce(generatedVersion)
    .mockResolvedValueOnce(generatedVersion)
    .mockResolvedValueOnce(generatedVersion);

  await getRejectionAnalysis(applicationId);
  await generateRejectionImprovement(applicationId, "CV");
  await generateRejectionImprovement(applicationId, "STAR");
  await generateRejectionImprovement(applicationId, "COVER_LETTER");

  expect(apiClient.get).toHaveBeenCalledWith(
    `/applications/${applicationId}/rejection-analysis`,
  );
  expect(apiClient.post).toHaveBeenNthCalledWith(
    1,
    `/applications/${applicationId}/rejection-improvements/CV/generate`,
    {},
  );
  expect(apiClient.post).toHaveBeenNthCalledWith(
    2,
    `/applications/${applicationId}/rejection-improvements/STAR/generate`,
    {},
  );
  expect(apiClient.post).toHaveBeenNthCalledWith(
    3,
    `/applications/${applicationId}/rejection-improvements/COVER_LETTER/generate`,
    {},
  );
  expect(apiClient.get).not.toHaveBeenCalledWith(
    `/applications/${jobId}/rejection-analysis`,
  );
});
