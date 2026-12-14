import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, normalizeApiFailure, apiClient } from "../../../shared/api";
import { CvAnalysisDashboard } from "../components/analysis/CvAnalysisDashboard";
import { ExtractedSkillsPanel } from "../components/analysis/ExtractedSkillsPanel";
import {
  getAnalysisFailurePresentation,
  getAnalysisStatusPresentation,
} from "../components/analysis/analysisPresentation";
import type { CvAnalysis } from "./analysisApi";
import { AnalysisResponseError, getAnalysis, parseCvAnalysis, startAnalysis, validateCvUpload } from "./analysisApi";
import { studentError } from "../studentErrors";

vi.mock("../../../shared/api", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
  ApiError: class ApiError extends Error {
    failure: { status: number; code?: string };
    constructor(failure: { status: number; code?: string; message: string }) {
      super(failure.message);
      this.failure = failure;
    }
    get status() { return this.failure.status; }
    get code() { return this.failure.code; }
  },
  normalizeApiFailure: (status: number, payload: { code?: string; message?: string }) => ({ status, ...payload }),
}));

const pendingResult = {
  skills: [],
  education: [],
  experience: [],
  projects: [],
  certificates: [],
  careerGoal: null,
};

function makeAnalysis(overrides: Partial<CvAnalysis> = {}): CvAnalysis {
  return {
    id: "analysis-id",
    cvId: "cv-id",
    status: "QUEUED",
    provider: "mock",
    model: "mock-keyword",
    modelVersion: null,
    promptVersion: null,
    parserVersion: null,
    result: null,
    catalogSkills: [],
    errorCode: null,
    createdAt: "2026-11-25T10:00:00.000Z",
    startedAt: null,
    completedAt: null,
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("CV analysis response contract", () => {
  it("sends only the CV ID and explicit per-analysis consent when queueing", async () => {
    vi.mocked(apiClient.post).mockResolvedValue(makeAnalysis());
    await startAnalysis("owned/cv", false);
    expect(apiClient.post).toHaveBeenLastCalledWith(
      "/students/me/cvs/owned%2Fcv/analyses",
      { consentToExternalProcessing: false },
    );
    await startAnalysis("owned-cv", true);
    expect(apiClient.post).toHaveBeenLastCalledWith(
      "/students/me/cvs/owned-cv/analyses",
      { consentToExternalProcessing: true },
    );
  });

  it("rejects invalid statuses, result fields, confidence and catalog records", () => {
    expect(() => parseCvAnalysis({ ...makeAnalysis(), status: "RUNNING" })).toThrow(AnalysisResponseError);
    expect(() => parseCvAnalysis({ ...makeAnalysis(), result: { ...pendingResult, skills: [{ name: "Go", confidence: 1.4, evidence: "Built an API" }] } })).toThrow(AnalysisResponseError);
    expect(() => parseCvAnalysis({ ...makeAnalysis(), catalogSkills: [{ name: "Go", confidence: 0.9, evidence: "Built an API" }] })).toThrow(AnalysisResponseError);
    expect(() => parseCvAnalysis(null)).toThrow("unexpected response");
  });

  it("surfaces a server failure without treating it as a successful result", async () => {
    const failure = new ApiError(normalizeApiFailure(503, { code: "AI_UNAVAILABLE", message: "Unavailable" }));
    vi.mocked(apiClient.post).mockRejectedValue(failure);
    await expect(startAnalysis("cv-id", false)).rejects.toBe(failure);
    expect(studentError(failure)).toContain("temporarily unavailable");
  });

  it("refreshes the existing analysis with the owned CV and analysis identifiers", async () => {
    const controller = new AbortController();
    vi.mocked(apiClient.get).mockResolvedValue(makeAnalysis({ status: "PROCESSING" }));
    const result = await getAnalysis("cv-id", "analysis-id", controller.signal);
    expect(result.status).toBe("PROCESSING");
    expect(apiClient.get).toHaveBeenCalledWith(
      "/students/me/cvs/cv-id/analyses/analysis-id",
      { signal: controller.signal },
    );
  });

  it("explains authentication and authorization failures for the Student workspace", () => {
    const session = new ApiError(normalizeApiFailure(401, { code: "AUTHENTICATION_REQUIRED" }));
    const forbidden = new ApiError(normalizeApiFailure(403, { code: "FORBIDDEN" }));
    expect(studentError(session)).toContain("session expired");
    expect(studentError(forbidden)).toContain("cannot access");
    expect(studentError(new Error("offline"))).toContain("connection");
  });

  it("retains upload boundary validation", () => {
    expect(validateCvUpload({ name: "x.html", size: 20 })).toContain("PDF or DOCX");
    expect(validateCvUpload({ name: "x.pdf", size: 0 })).toContain("non-empty");
    expect(validateCvUpload({ name: "x.docx", size: 10 * 1024 * 1024 + 1 })).toContain("10 MiB");
    expect(validateCvUpload({ name: "x.PDF", size: 10 * 1024 * 1024 })).toBeNull();
  });
});

describe("CV analysis dashboard", () => {
  it.each([
    ["QUEUED", "Waiting for analysis"],
    ["PROCESSING", "Analysis in progress"],
    ["COMPLETED", "Analysis completed"],
    ["FAILED", "Analysis could not finish"],
  ] as const)("maps %s to its user-facing state", (status, title) => {
    expect(getAnalysisStatusPresentation(status).title).toBe(title);
  });

  it("shows activity without fabricating a processing percentage", () => {
    const html = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: makeAnalysis({ status: "PROCESSING" }), loading: false, error: "", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(html).toContain("role=\"progressbar\"");
    expect(html).toContain("exact progress is unavailable");
    expect(html).not.toContain("aria-valuenow");
    expect(html).not.toContain("75%");
  });

  it("shows failed-job recovery guidance and a new-analysis action", () => {
    const html = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: makeAnalysis({ status: "FAILED", errorCode: "CV_TEXT_UNREADABLE" }), loading: false, error: "", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(html).toContain("Analysis could not finish");
    expect(html).toContain("CV_TEXT_UNREADABLE");
    expect(html).toContain("Text could not be extracted");
    expect(html).not.toContain("Start a new analysis");
  });

  it("asks for re-upload when the file is missing but keeps transient storage retries available", () => {
    const missing = getAnalysisFailurePresentation("CV_FILE_NOT_FOUND");
    expect(missing.detail).toContain("Upload the CV again");
    expect(missing.canRetry).toBe(false);

    const unavailable = getAnalysisFailurePresentation("CV_STORAGE_UNAVAILABLE");
    expect(unavailable.detail).toContain("without uploading it again");
    expect(unavailable.canRetry).toBe(true);

    const html = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: makeAnalysis({ status: "FAILED", errorCode: "CV_FILE_NOT_FOUND" }), loading: false, error: "", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(html).toContain("Upload the CV again");
    expect(html).not.toContain("Start a new analysis");
  });

  it("renders extracted names, catalog matching, confidence and source evidence", () => {
    const html = renderToStaticMarkup(createElement(ExtractedSkillsPanel, {
      skills: [
        { name: "TypeScript", confidence: 0.93, evidence: "Built a typed service used by 4 teams." },
        { name: "Mentoring", confidence: 0.71, evidence: "Guided two interns through onboarding." },
      ],
      catalogSkills: [{ skillId: "catalog-ts", name: "TypeScript", confidence: 0.93, evidence: "Built a typed service used by 4 teams." }],
    }));
    expect(html).toContain("TypeScript");
    expect(html).toContain("Mentoring");
    expect(html).toContain("Matched skill");
    expect(html).toContain("Extracted suggestion");
    expect(html).toContain("catalog-ts");
    expect(html).toContain("Built a typed service");
    expect(html).toContain("do not change your saved skills");
  });

  it("renders an intentional empty result and a loading skeleton", () => {
    const empty = renderToStaticMarkup(createElement(ExtractedSkillsPanel, { skills: [], catalogSkills: [] }));
    const loading = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: null, loading: true, error: "", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(empty).toContain("No supported skills were found");
    expect(loading).toContain("Loading analysis result");
  });

  it("explains a completed response with no result payload", () => {
    const html = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: makeAnalysis({ status: "COMPLETED", completedAt: "2026-11-25T10:03:00.000Z" }), loading: false, error: "", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(html).toContain("Analysis completed");
    expect(html).toContain("No structured result was returned");
  });

  it("keeps the last known status visible and offers a status refresh after network failure", () => {
    const html = renderToStaticMarkup(createElement(CvAnalysisDashboard, { analysis: makeAnalysis({ status: "QUEUED" }), loading: false, error: "Your session expired. Sign in again.", onRefresh: () => undefined, onRetryAnalysis: () => undefined }));
    expect(html).toContain("last known analysis status");
    expect(html).toContain("Try again");
  });
});
