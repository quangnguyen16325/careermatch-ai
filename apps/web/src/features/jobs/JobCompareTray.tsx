import { Scales, Trash, X } from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../shared/i18n";
import { MAX_COMPARE_JOBS, useJobCompare } from "./JobCompareContext";

export function JobCompareTray({
  hidden = false,
  onCompare,
}: {
  hidden?: boolean;
  onCompare: () => void;
}) {
  const { tx } = useI18n();
  const compare = useJobCompare();

  if (hidden || !compare || compare.selectedJobs.length === 0) {
    return null;
  }

  const { selectedJobs, removeJob, clearJobs } = compare;
  const ready = selectedJobs.length >= 2;

  return (
    <aside
      aria-label={tx("Job comparison tray", "Thanh so sánh việc làm")}
      className="fixed bottom-4 left-1/2 z-40 w-[min(96vw,56rem)] -translate-x-1/2 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)]/95 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            <Scales size={14} weight="duotone" aria-hidden="true" />
            {tx(
              `Compare (${selectedJobs.length}/${MAX_COMPARE_JOBS})`,
              `So sánh (${selectedJobs.length}/${MAX_COMPARE_JOBS})`,
            )}
          </span>
          {selectedJobs.map((job) => (
            <span
              key={job.id}
              className="inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg)] px-2.5 py-1 text-xs font-medium text-[var(--cm-ink)]"
            >
              <span className="truncate">{job.title}</span>
              <button
                type="button"
                aria-label={tx(
                  `Remove ${job.title} from comparison`,
                  `Bỏ ${job.title} khỏi danh sách so sánh`,
                )}
                onClick={() => removeJob(job.id)}
                className="rounded-full p-0.5 text-[var(--cm-muted)] transition hover:bg-[var(--cm-surface)] hover:text-[var(--cm-ink)]"
              >
                <X size={12} weight="bold" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={clearJobs}
          >
            <Trash size={14} weight="duotone" aria-hidden="true" />
            {tx("Clear", "Xóa")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!ready}
            onClick={onCompare}
          >
            <Scales size={14} weight="duotone" aria-hidden="true" />
            {ready
              ? tx("Compare now", "So sánh ngay")
              : tx("Select 1 more job", "Chọn thêm 1 việc làm")}
          </Button>
        </div>
      </div>
    </aside>
  );
}
