import { describe, expect, it } from "vitest";
import { ApiError } from "../../shared/api/apiError";
import { startupFailureMessage } from "./startupErrors";

const vietnamese = (_en: string, vi: string) => vi;
describe("startup request errors", () => {
  it.each([0, 401, 403, 404, 409, 500])("provides a safe Vietnamese message for status %i", (status) => {
    const error = new ApiError({ status, message: "sensitive server detail", details: [] });
    expect(startupFailureMessage(error, vietnamese)).not.toContain("sensitive server detail");
    expect(startupFailureMessage(error, vietnamese).length).toBeGreaterThan(10);
  });
});
