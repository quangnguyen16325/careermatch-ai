import { describe, expect, it } from "vitest";
import type { StudentProfile } from "../api";
import { reconcileProfileRefresh } from "./profileRefresh";
const base: StudentProfile = {
  id: "student", fullName: "Student", headline: "Original", version: 1,
  location: null, biography: null, careerGoal: null, graduationYear: null,
  education: [], experience: [], projects: [], skills: [],
  createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
};
describe("skills refresh must not overwrite concurrent profile details", () => {
  it("synchronizes pristine fields and their version after another tab edits them", () => {
    expect(reconcileProfileRefresh(base, false, { ...base, headline: "Other tab", version: 2 }))
      .toEqual({ syncForm: true, advanceVersion: true, needsReview: false });
  });
  it("preserves a dirty form's original version when remote details changed", () => {
    expect(reconcileProfileRefresh(base, true, { ...base, headline: "Other tab", version: 2 }))
      .toEqual({ syncForm: false, advanceVersion: false, needsReview: true });
  });
  it.each([
    { education: [{ institution: "University", qualification: "BSc", startDate: "2024-01-01" }] },
    { experience: [{ employer: "Company", title: "Developer", startDate: "2024-01-01" }] },
    { projects: [{ name: "Portal", description: "Student portal" }] },
    { graduationYear: 2028 },
  ])("requires review when a remote structured field changes", (change) => {
    expect(reconcileProfileRefresh(base, true, { ...base, ...change, version: 2 }).needsReview).toBe(true);
  });
  it("allows advancing the version for a skills-only change without losing dirty details", () => {
    expect(reconcileProfileRefresh(base, true, { ...base, version: 2 }))
      .toEqual({ syncForm: false, advanceVersion: true, needsReview: false });
  });
});
