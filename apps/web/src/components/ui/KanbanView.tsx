import type { ReactNode } from "react";

export type KanbanViewMode = "list" | "kanban";

function KanbanViewToggle({
  value,
  onChange,
  groupLabel,
  listLabel,
  kanbanLabel,
}: {
  value: KanbanViewMode;
  onChange: (mode: KanbanViewMode) => void;
  groupLabel: string;
  listLabel: string;
  kanbanLabel: string;
}) {
  const options: Array<{ value: KanbanViewMode; label: string }> = [
    { value: "list", label: listLabel },
    { value: "kanban", label: kanbanLabel },
  ];

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-white p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={
            value === option.value
              ? "min-h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white"
              : "min-h-9 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function KanbanBoard({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      className="grid w-max min-w-full auto-cols-[minmax(18rem,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2"
    >
      {children}
    </div>
  );
}

function KanbanColumn({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={`${title}: ${count}`}
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3"
    >
      <header className="flex items-center justify-between gap-2 px-1">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
          {count}
        </span>
      </header>
      <div className="flex min-h-16 flex-col gap-3">{children}</div>
    </section>
  );
}

function KanbanCard({ children }: { children: ReactNode }) {
  return <div className="min-w-0">{children}</div>;
}

export { KanbanBoard, KanbanCard, KanbanColumn, KanbanViewToggle };
