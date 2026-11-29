import { useUiCopy } from "../../shared/i18n/uiCopy";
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
  emerald: "cm-badge--success",
  violet: "cm-badge--ai",
  sky: "cm-badge--info",
  amber: "cm-badge--warning",
  teal: "cm-icon-badge--teal",
};

function PageHeader({
  actions,
  description,
  eyebrow,
  eyebrowIcon,
  tone = "emerald",
  title,
}: PageHeaderProps) {
  const ui = useUiCopy();
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p
            className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.12em] ${eyebrowToneClasses[tone]}`}
          >
            {eyebrowIcon}
            <span>{ui(eyebrow)}</span>
          </p>
        ) : null}
        <h1 className="text-[clamp(1.5rem,2.6vw,2rem)] font-extrabold tracking-tight text-[var(--cm-ink)] leading-tight">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--cm-muted)] sm:text-[0.95rem]">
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
