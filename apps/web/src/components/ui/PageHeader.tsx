import type { ReactNode } from "react";

type PageHeaderTone = "emerald" | "violet" | "sky" | "amber" | "teal";

type PageHeaderProps = {
  eyebrow?: string;
  eyebrowIcon?: ReactNode;
  tone?: PageHeaderTone;
  title: string;
  description?: string;
  actions?: ReactNode;
};

const eyebrowToneClasses: Record<PageHeaderTone, string> = {
  emerald: "border-emerald-200/80 bg-emerald-50/90 text-emerald-800",
  violet: "border-indigo-200/80 bg-indigo-50/90 text-indigo-800",
  sky: "border-sky-200/80 bg-sky-50/90 text-sky-800",
  amber: "border-amber-200/80 bg-amber-50/90 text-amber-900",
  teal: "border-teal-200/80 bg-teal-50/90 text-teal-800",
};

function PageHeader({
  actions,
  description,
  eyebrow,
  eyebrowIcon,
  tone = "emerald",
  title,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p
            className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${eyebrowToneClasses[tone]}`}
          >
            {eyebrowIcon}
            <span>{eyebrow}</span>
          </p>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-[15px]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export { PageHeader };
export type { PageHeaderProps, PageHeaderTone };
