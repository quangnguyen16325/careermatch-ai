import { describe, expect, it } from "vitest";
import { validateCategoryInput, validateSkillInput } from "./validation";

describe("catalog validation", () => {
  it("trims and accepts a skill name within the API limit", () => {
    expect(validateSkillInput({ name: "  TypeScript  " })).toEqual({});
    expect(validateSkillInput({ name: "s".repeat(100) })).toEqual({});
  });

  it("rejects missing and overlong skill names", () => {
    expect(validateSkillInput({ name: "  " })).toHaveProperty("name");
    expect(validateSkillInput({ name: "s".repeat(101) })).toHaveProperty(
      "name",
    );
  });

  it("validates category name and optional description limits", () => {
    expect(
      validateCategoryInput({ name: "AI", description: "d".repeat(500) }),
    ).toEqual({});
    expect(validateCategoryInput({ name: "A" })).toHaveProperty("name");
    expect(validateCategoryInput({ name: "A".repeat(101) })).toHaveProperty(
      "name",
    );
    expect(
      validateCategoryInput({ name: "AI", description: "d".repeat(501) }),
    ).toHaveProperty("description");
  });

  it("allows a partial category update without a name", () => {
    expect(validateCategoryInput({ description: "Updated" }, true)).toEqual({});
    expect(validateCategoryInput({ description: null }, true)).toEqual({});
    expect(validateCategoryInput({ name: "" }, true)).toHaveProperty("name");
  });
});
