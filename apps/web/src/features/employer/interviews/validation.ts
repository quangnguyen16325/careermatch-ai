import type { CreateInterviewInvitationInput } from "./types";

export type InvitationField = keyof CreateInterviewInvitationInput;
export type InvitationErrors = Partial<Record<InvitationField, string>>;

export function validateInterviewInvitation(
  input: CreateInterviewInvitationInput,
  availableApplicationIds: readonly string[],
): InvitationErrors {
  const errors: InvitationErrors = {};
  if (!input.applicationId.trim()) {
    errors.applicationId = "Select an application.";
  } else if (!availableApplicationIds.includes(input.applicationId)) {
    errors.applicationId = "Select an application from the available list.";
  }

  const scheduledAt = new Date(input.scheduledAt);
  if (!input.scheduledAt || Number.isNaN(scheduledAt.getTime())) {
    errors.scheduledAt = "Enter a valid date and time.";
  }

  if (!Number.isInteger(input.durationMin) || input.durationMin < 1) {
    errors.durationMin = "Duration must be a positive whole number of minutes.";
  }

  if (input.meetingUrl) {
    try {
      const url = new URL(input.meetingUrl);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        errors.meetingUrl = "Enter a valid HTTP or HTTPS meeting URL.";
      }
    } catch {
      errors.meetingUrl = "Enter a valid HTTP or HTTPS meeting URL.";
    }
  }

  return errors;
}
