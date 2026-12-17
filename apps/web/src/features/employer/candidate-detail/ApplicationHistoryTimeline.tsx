import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { Card } from "../../../components/ui/Card";
import { getHistoryItems } from "./historyView";
import type { CandidateApplicationHistoryEntry } from "./types";

type ApplicationHistoryTimelineProps = {
  entries: CandidateApplicationHistoryEntry[] | null | undefined;
};

function ApplicationHistoryTimeline({
  entries,
}: ApplicationHistoryTimelineProps) {
  const ui = useUiCopy();
  const items = getHistoryItems(entries);
  return (
    <Card>
      <h3 className="font-semibold">{ui("Application status history")}</h3>
      {items.length ? (
        <ol className="mt-4 space-y-4">
          {items.map((item) => (
            <li className="border-l-2 border-slate-200 pl-4" key={item.id}>
              <p className="font-medium">{item.status}</p>
              <p className="mt-1 text-sm text-slate-600">
                {item.time} · {item.actor}
              </p>
              <p className="mt-1 text-sm text-slate-600">{item.reason}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-sm text-slate-600">
          {ui("No status history is available.")}
        </p>
      )}
    </Card>
  );
}

export { ApplicationHistoryTimeline };
