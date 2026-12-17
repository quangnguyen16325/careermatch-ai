import type { StudentProfile } from "../api";

import { toStudentProfileForm } from "../pages/profileForm";

// A skills refresh must never lend a newer version to stale profile fields.
export function reconcileProfileRefresh(base: StudentProfile, dirty: boolean, latest: StudentProfile) {
  const detailsUnchanged = JSON.stringify(toStudentProfileForm(base)) === JSON.stringify(toStudentProfileForm(latest));
  return { syncForm: !dirty, advanceVersion: !dirty || detailsUnchanged, needsReview: dirty && !detailsUnchanged };
}
