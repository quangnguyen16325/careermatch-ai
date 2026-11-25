import { describe, expect, it } from "vitest";
import type { StudentSkill } from "../api";
import {
  addSkill,
  isSkillSelected,
  normalizeSkillSelection,
  removeSkill,
  updateSkillLevel,
  validateSkillSelection,
} from "./skillSelection";

const first: StudentSkill = {
  skillId: "10000000-0000-4000-8000-000000000001",
  name: "React",
  level: 2,
  source: "MANUAL",
};
const second: StudentSkill = {
  skillId: "10000000-0000-4000-8000-000000000002",
  name: "TypeScript",
  level: null,
  source: "MANUAL",
};

describe("skill selection helpers", () => {
  it("adds a catalog skill immutably and rejects duplicate IDs ignoring case", () => {
    const original = [first];
    const added = addSkill(original, second);
    expect(added).toEqual({ skills: [first, second], error: null });
    expect(original).toEqual([first]);
    expect(
      addSkill(original, { ...first, skillId: first.skillId.toUpperCase() }).error,
    ).toContain("already");
    expect(isSkillSelected(original, first.skillId.toUpperCase())).toBe(true);
  });

  it("removes a skill and updates levels including null", () => {
    expect(removeSkill([first, second], first.skillId)).toEqual([second]);
    expect(updateSkillLevel([first], first.skillId, null).skills[0].level).toBeNull();
    expect(updateSkillLevel([first], first.skillId, 5).skills[0].level).toBe(5);
  });

  it("validates integer levels from one through five", () => {
    expect(validateSkillSelection([first])).toBeNull();
    for (const level of [1, 2, 3, 4, 5]) {
      expect(validateSkillSelection([{ ...first, level }])).toBeNull();
    }
    for (const level of [0, 6, 1.5]) {
      expect(validateSkillSelection([{ ...first, level }])).toContain("level");
    }
    expect(updateSkillLevel([first], first.skillId, 0).error).toContain("level");
  });

  it("rejects duplicate and invalid IDs and enforces the 100 skill limit", () => {
    expect(
      validateSkillSelection([
        first,
        { ...second, skillId: first.skillId.toUpperCase() },
      ]),
    ).toContain("once");
    expect(validateSkillSelection([{ ...first, skillId: "not-a-uuid" }])).toContain("invalid");
    const hundred = Array.from({ length: 100 }, (_, index) => ({
      ...first,
      skillId: `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    }));
    const extra = { ...second, skillId: "20000000-0000-4000-8000-000000000001" };
    expect(addSkill(hundred, extra).error).toContain("100");
    expect(validateSkillSelection([...hundred, extra])).toContain("100");
  });

  it("normalizes duplicate IDs without mutating the input", () => {
    const duplicate = { ...second, skillId: first.skillId.toUpperCase() };
    const input = [first, duplicate];
    expect(normalizeSkillSelection(input)).toEqual([first]);
    expect(input).toEqual([first, duplicate]);
  });
});
