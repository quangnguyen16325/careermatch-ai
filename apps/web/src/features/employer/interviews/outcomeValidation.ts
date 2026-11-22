export type OutcomeDraft = { label: string; notes: string };
export type OutcomeErrors = Partial<Record<keyof OutcomeDraft, string>>;

export function validateOutcomeDraft(draft: OutcomeDraft): OutcomeErrors {
  const errors: OutcomeErrors = {};
  if (!["ACCEPTED","REJECTED"].includes(draft.label)) errors.label = "Choose Accept or Reject.";
  if (draft.notes.trim().length > 2000) errors.notes = "Notes must be at most 2000 characters.";
  return errors;
}
