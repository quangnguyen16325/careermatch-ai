import { describe, expect, it } from "vitest";
import { validateOutcomeDraft } from "./outcomeValidation";

describe("validateOutcomeDraft", () => {
  it("requires a non-whitespace human-entered outcome", () => {
    expect(
      validateOutcomeDraft({ label: "  ", notes: "A note" }),
    ).toHaveProperty("label");
  });

  it("accepts only backend-supported human decisions", () => {
    expect(
      validateOutcomeDraft({
        label: "ACCEPTED",
        notes: "",
      }),
    ).toEqual({});
    expect(validateOutcomeDraft({label:"Continue discussion",notes:""})).toHaveProperty("label");
  });
});
