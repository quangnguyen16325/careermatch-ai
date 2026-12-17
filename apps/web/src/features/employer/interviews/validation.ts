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
  } else if (scheduledAt.getTime() < Date.now() + 60 * 60 * 1000) {
    errors.scheduledAt = "Schedule the interview at least one hour from now.";
  }

  if (!Number.isInteger(input.durationMin) || input.durationMin < 15 || input.durationMin > 180) {
    errors.durationMin = "Duration must be a whole number between 15 and 180 minutes.";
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

  if ((input.location?.length || 0) > 500) errors.location = "Location must be at most 500 characters.";
  if ((input.notes?.length || 0) > 2000) errors.notes = "Instructions must be at most 2000 characters.";
  return errors;
}
