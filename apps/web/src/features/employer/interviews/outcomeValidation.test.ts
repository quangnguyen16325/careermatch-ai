import { describe, expect, it } from "vitest";
import { validateOutcomeDraft } from "./outcomeValidation";

describe("validateOutcomeDraft", () => {
  it("requires a non-whitespace human-entered outcome", () => {
    expect(
      validateOutcomeDraft({ label: "  ", notes: "A note" }),
    ).toHaveProperty("label");
  });

  it("accepts a human-entered label without inferring a decision enum", () => {
    expect(
      validateOutcomeDraft({
        label: "Continue to final discussion",
        notes: "",
      }),
    ).toEqual({});
  });
});
