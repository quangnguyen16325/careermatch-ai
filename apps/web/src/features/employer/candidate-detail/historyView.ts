import type { CandidateApplicationHistoryEntry } from "./types";

export type HistoryItemView = {
  id: string;
  status: string;
  time: string;
  actor: string;
  reason: string;
};

export function getHistoryItems(
  entries: CandidateApplicationHistoryEntry[] | null | undefined,
): HistoryItemView[] {
  return (entries ?? []).map((entry) => {
    const parsed = entry.changedAt ? new Date(entry.changedAt) : null;
    return {
      id: entry.id,
      status: entry.status || "Status unavailable",
      time:
        parsed && !Number.isNaN(parsed.getTime())
          ? parsed.toLocaleString()
          : "Time unavailable",
      actor: entry.actorLabel?.trim() || "Actor not provided",
      reason: entry.reason?.trim() || "Reason not provided",
    };
  });
}
