import { describe, expect, it, vi } from "vitest";
import { startAnalysis, validateCvUpload } from "./analysisApi";
import { apiClient } from "../../../shared/api";
vi.mock("../../../shared/api", () => ({ apiClient: { post: vi.fn() } }));
describe("owned analysis UI boundary", () => {
  it("sends explicit per-analysis consent without choosing the server provider/model", async () => {
    await startAnalysis("owned-cv", false);
    expect(apiClient.post).toHaveBeenLastCalledWith(
      "/students/me/cvs/owned-cv/analyses",
      { consentToExternalProcessing: false },
    );
    await startAnalysis("owned-cv", true);
    expect(apiClient.post).toHaveBeenLastCalledWith(
      "/students/me/cvs/owned-cv/analyses",
      { consentToExternalProcessing: true },
    );
  });
  it("rejects unsupported, empty, and oversized files before sending them", () => {
    expect(validateCvUpload({ name: "x.html", size: 20 })).toContain(
      "PDF or DOCX",
    );
    expect(validateCvUpload({ name: "x.pdf", size: 0 })).toContain("non-empty");
    expect(
      validateCvUpload({ name: "x.docx", size: 10 * 1024 * 1024 + 1 }),
    ).toContain("10 MiB");
    expect(
      validateCvUpload({ name: "x.PDF", size: 10 * 1024 * 1024 }),
    ).toBeNull();
  });
});
