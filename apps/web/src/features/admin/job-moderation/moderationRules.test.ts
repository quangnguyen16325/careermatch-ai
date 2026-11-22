import { describe, expect, it } from "vitest";
import {
  getAdminJobActions,
  getAdminJobDecisionStatus,
  isAdminJobActionAllowed,
  validateAdminJobRejectionReason,
} from "./moderationRules";

describe("Admin job moderation rules", () => {
  it("matches backend next actions for every job status", () => {
    expect(getAdminJobActions("DRAFT")).toEqual([]);
    expect(getAdminJobActions("PENDING_APPROVAL")).toEqual([
      "approve",
      "reject",
    ]);
    expect(getAdminJobActions("PUBLISHED")).toEqual(["reject", "close"]);
    expect(getAdminJobActions("REJECTED")).toEqual([]);
    expect(getAdminJobActions("CLOSED")).toEqual([]);
  });

  it("maps decisions to backend statuses and blocks invalid transitions", () => {
    expect(getAdminJobDecisionStatus("approve")).toBe("PUBLISHED");
    expect(getAdminJobDecisionStatus("reject")).toBe("REJECTED");
    expect(getAdminJobDecisionStatus("close")).toBe("CLOSED");
    expect(isAdminJobActionAllowed("DRAFT", "approve")).toBe(false);
    expect(isAdminJobActionAllowed("PUBLISHED", "close")).toBe(true);
  });

  it("trims and validates rejection reasons using the backend boundary", () => {
    expect(validateAdminJobRejectionReason("   ").valid).toBe(false);
    expect(validateAdminJobRejectionReason("123456789").valid).toBe(false);
    expect(validateAdminJobRejectionReason(" 1234567890 ")).toEqual({
      valid: true,
      value: "1234567890",
    });
    expect(validateAdminJobRejectionReason("x".repeat(1000)).valid).toBe(true);
    expect(validateAdminJobRejectionReason("x".repeat(1001)).valid).toBe(false);
  });
});
