import type { DragEventHandler, ReactNode } from "react";
import { nextKanbanLaneIndex } from "../applicationStatus";

export type KanbanBoardProps = {
  label: string;
  description?: string;
  children: ReactNode;
  className?: string;
};

export function KanbanBoard({
  label,
  description,
  children,
  className = "",
}: KanbanBoardProps) {
  return (
    <section aria-label={label} className={`min-w-0 ${className}`}>
      {description ? <p className="sr-only">{description}</p> : null}
      <div
        aria-label={`${label} lanes`}
        className="-mx-2 overflow-x-auto overscroll-x-contain px-2 pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:mx-0 sm:px-0"
        role="region"
        tabIndex={0}
        onKeyDown={(event) => {
          const targetIsRegion = event.target === event.currentTarget;
          const targetIsLane = event.target instanceof HTMLElement && event.target.matches("[data-kanban-lane]");
          if ((!targetIsRegion && !targetIsLane) || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
          const region = event.currentTarget;
          const laneElements = region.querySelectorAll<HTMLElement>("[data-kanban-lane]");
          if (!laneElements.length) return;
          event.preventDefault();
          const direction = event.key === "ArrowLeft" ? -1 : 1;
          const current = targetIsLane ? Array.from(laneElements).indexOf(event.target as HTMLElement) : -1;
          const next = nextKanbanLaneIndex(current, direction, laneElements.length);
          laneElements[next]?.focus();
        }}
      >
        <div className="grid min-w-max grid-flow-col auto-cols-[minmax(min(18rem,82vw),22rem)] items-start gap-3 sm:gap-4">
          {children}
        </div>
      </div>
    </section>
  );
}

export type KanbanColumnProps = {
  id: string;
  label: string;
  count: number;
  itemsCount: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onRetry?: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onDragOver?: DragEventHandler<HTMLElement>;
  onDrop?: DragEventHandler<HTMLElement>;
  dropTarget?: boolean;
  children: ReactNode;
};

export function KanbanColumn({
  id,
  label,
  count,
  itemsCount,
  loading = false,
  error = null,
  emptyMessage = "No applications in this lane.",
  onRetry,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onDragOver,
  onDrop,
  dropTarget = false,
  children,
}: KanbanColumnProps) {
  const headingId = `kanban-lane-${id}-heading`;

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={loading || loadingMore}
      data-kanban-lane
      tabIndex={-1}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`min-w-0 rounded-2xl border p-3 transition-colors sm:p-4 ${dropTarget ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-300" : "border-slate-200 bg-slate-50/80"}`}
    >
      <header className="mb-3 flex min-w-0 items-center justify-between gap-2">
        <h2 id={headingId} className="min-w-0 truncate text-sm font-semibold text-slate-900">
          {label}
        </h2>
        <span
          aria-label={`${count} total`}
          className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200"
        >
          {count}
        </span>
      </header>

      {error ? (
        <KanbanErrorState message={error} onRetry={onRetry} />
      ) : loading && itemsCount === 0 ? (
        <div aria-label={`Loading ${label}`} role="status" className="space-y-3">
          <span className="sr-only">Loading {label}</span>
          <KanbanCardSkeleton />
          <KanbanCardSkeleton />
        </div>
      ) : itemsCount === 0 ? (
        <KanbanEmptyState message={emptyMessage} />
      ) : (
        <div className="space-y-3">{children}</div>
      )}

      {!error && hasMore && onLoadMore ? (
        <KanbanLoadMore loading={loadingMore} onClick={onLoadMore} />
      ) : null}
    </section>
  );
}

export type KanbanCardProps = {
  label: string;
  children: ReactNode;
  className?: string;
  draggable?: boolean;
  onDragStart?: DragEventHandler<HTMLElement>;
  onDragEnd?: DragEventHandler<HTMLElement>;
};

export function KanbanCard({ label, children, className = "", draggable = false, onDragStart, onDragEnd }: KanbanCardProps) {
  return (
    <article
      aria-label={label}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
    >
      {children}
    </article>
  );
}

export function KanbanCardSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse rounded-xl border border-slate-200 bg-white p-4">
      <div className="h-4 w-2/3 rounded bg-slate-200" />
      <div className="mt-3 h-3 w-full rounded bg-slate-100" />
      <div className="mt-2 h-3 w-3/4 rounded bg-slate-100" />
    </div>
  );
}

export function KanbanEmptyState({ message }: { message: string }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-3 py-6 text-center text-sm text-slate-600">
      {message}
    </p>
  );
}

export function KanbanErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div aria-live="polite" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
      <p role="alert">{message}</p>
      {onRetry ? (
        <button
          className="mt-3 min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
          onClick={onRetry}
          type="button"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function KanbanLoadMore({
  loading,
  onClick,
}: {
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-busy={loading}
      className="mt-3 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-wait disabled:opacity-60"
      disabled={loading}
      onClick={onClick}
      type="button"
    >
      {loading ? "Loading…" : "Load more"}
    </button>
  );
}

export type KanbanViewMode = "list" | "kanban";

export function KanbanViewToggle({
  value,
  onChange,
}: {
  value: KanbanViewMode;
  onChange: (mode: KanbanViewMode) => void;
}) {
  const options: readonly KanbanViewMode[] = ["list", "kanban"];
  return (
    <div aria-label="Application view" className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group">
      {options.map((mode) => (
        <button
          aria-pressed={value === mode}
          className={`min-h-10 rounded-lg px-3 text-sm font-medium capitalize focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-600 ${value === mode ? "bg-emerald-700 text-white" : "text-slate-700 hover:bg-slate-100"}`}
          key={mode}
          onClick={() => onChange(mode)}
          type="button"
        >
          {mode === "list" ? "List view" : "Kanban view"}
        </button>
      ))}
    </div>
  );
}
