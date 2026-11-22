export type OutcomeDraft = { label: string; notes: string };
export type OutcomeErrors = Partial<Record<keyof OutcomeDraft, string>>;

export function validateOutcomeDraft(draft: OutcomeDraft): OutcomeErrors {
  const errors: OutcomeErrors = {};
  if (!draft.label.trim()) errors.label = "Enter the human-entered outcome.";
  return errors;
}
