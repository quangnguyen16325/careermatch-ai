import { describe, expect, it } from "vitest";
import { ApiError, normalizeApiFailure } from "../../shared/api";
import { rejectionAnalysisErrorMessage } from "./studentErrors";

describe("rejection analysis error messages", () => {
  it.each([
    ["NETWORK_ERROR", "Could not connect to the server."],
    ["AI_TIMEOUT", "taking longer than expected"],
    ["AI_UNAVAILABLE", "temporarily unavailable"],
    ["APPLICATION_NOT_FOUND", "application could not be found"],
    ["APPLICATION_NOT_DECLINED", "only available for declined applications"],
    ["AI_INVALID_RESPONSE", "invalid response"],
  ])("maps %s to a safe actionable message", (code, expected) => {
    const error = new ApiError(
      normalizeApiFailure(503, { code, message: "private internal detail" }),
    );
    const message = rejectionAnalysisErrorMessage(error);
    expect(message).toContain(expected);
    expect(message).not.toContain("private internal detail");
  });

  it("maps stored worker failures to a safe retry message", () => {
    expect(rejectionAnalysisErrorMessage("AI_INVALID_REQUEST")).toContain(
      "invalid response",
    );
  });

  it("does not mistake an unavailable API route for a missing application", () => {
    const error = new ApiError(
      normalizeApiFailure(404, { message: "Cannot GET /internal/path" }),
    );
    expect(rejectionAnalysisErrorMessage(error)).toContain(
      "service is not available",
    );
    expect(rejectionAnalysisErrorMessage(error)).not.toContain(
      "application could not be found",
    );
  });
});
