import type { StudentProfile } from "../api";

const fields = ["fullName", "headline", "location", "biography", "careerGoal"] as const;
export function profileValues(profile: StudentProfile) {
  return Object.fromEntries(fields.map(key => [key, profile[key] ?? ""])) as Record<(typeof fields)[number], string>;
}

// A skills refresh must never lend a newer version to stale profile fields.
export function reconcileProfileRefresh(base: StudentProfile, dirty: boolean, latest: StudentProfile) {
  const detailsUnchanged = JSON.stringify(profileValues(base)) === JSON.stringify(profileValues(latest));
  return { syncForm: !dirty, advanceVersion: !dirty || detailsUnchanged, needsReview: dirty && !detailsUnchanged };
}
