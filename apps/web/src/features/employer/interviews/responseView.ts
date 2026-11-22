import type { CandidateInterviewResponse } from "./types";

export type CandidateResponseView = {
  state: "pending" | "responded" | "unavailable";
  label: string;
  respondedAt: string | null;
  declineReason: string | null;
};

export function getCandidateResponseView(
  response: CandidateInterviewResponse | null | undefined,
): CandidateResponseView {
  if (!response) {
    return {
      state: "unavailable",
      label: "Candidate response unavailable",
      respondedAt: null,
      declineReason: null,
    };
  }

  if (response.status === "PENDING") {
    return {
      state: "pending",
      label: "Awaiting candidate response",
      respondedAt: null,
      declineReason: null,
    };
  }

  const parsed = response.respondedAt ? new Date(response.respondedAt) : null;
  return {
    state: "responded",
    label:
      response.status === "ACCEPTED"
        ? "Accepted by candidate"
        : "Declined by candidate",
    respondedAt:
      parsed && !Number.isNaN(parsed.getTime())
        ? parsed.toLocaleString()
        : null,
    declineReason:
      response.status === "DECLINED"
        ? response.declineReason?.trim() || null
        : null,
  };
}
