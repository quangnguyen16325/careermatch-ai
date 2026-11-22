import type {
  AdminJobAction,
  AdminJobDecisionStatus,
  AdminJobStatus,
} from "./types";

const STATUS_ACTIONS: Record<AdminJobStatus, AdminJobAction[]> = {
  DRAFT: [],
  PENDING_APPROVAL: ["approve", "reject"],
  PUBLISHED: ["reject", "close"],
  REJECTED: [],
  CLOSED: [],
};

const ACTION_STATUS: Record<AdminJobAction, AdminJobDecisionStatus> = {
  approve: "PUBLISHED",
  reject: "REJECTED",
  close: "CLOSED",
};

export function getAdminJobActions(status: AdminJobStatus): AdminJobAction[] {
  return [...STATUS_ACTIONS[status]];
}

export function isAdminJobActionAllowed(
  status: AdminJobStatus,
  action: AdminJobAction,
): boolean {
  return STATUS_ACTIONS[status].includes(action);
}

export function getAdminJobDecisionStatus(
  action: AdminJobAction,
): AdminJobDecisionStatus {
  return ACTION_STATUS[action];
}

export type RejectionReasonValidation =
  { valid: true; value: string } | { valid: false; message: string };

export function validateAdminJobRejectionReason(
  input: string,
): RejectionReasonValidation {
  const value = input.trim();
  if (value.length < 10)
    return {
      valid: false,
      message: "Rejection reason must contain at least 10 characters.",
    };
  if (value.length > 1000)
    return {
      valid: false,
      message: "Rejection reason cannot exceed 1000 characters.",
    };
  return { valid: true, value };
}
