import { describe, expect, it } from "vitest";
import type { StudentProfile } from "../api";
import { reconcileProfileRefresh } from "./profileRefresh";
const base = { fullName: "Student", headline: "Original", version: 1 } as StudentProfile;
describe("skills refresh must not overwrite concurrent profile details", () => {
  it("synchronizes pristine fields and their version after another tab edits them", () => {
    expect(reconcileProfileRefresh(base, false, { ...base, headline: "Other tab", version: 2 }))
      .toEqual({ syncForm: true, advanceVersion: true, needsReview: false });
  });
  it("preserves a dirty form's original version when remote details changed", () => {
    expect(reconcileProfileRefresh(base, true, { ...base, headline: "Other tab", version: 2 }))
      .toEqual({ syncForm: false, advanceVersion: false, needsReview: true });
  });
  it("allows advancing the version for a skills-only change without losing dirty details", () => {
    expect(reconcileProfileRefresh(base, true, { ...base, version: 2 }))
      .toEqual({ syncForm: false, advanceVersion: true, needsReview: false });
  });
});
