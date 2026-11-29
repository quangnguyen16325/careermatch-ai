import type { HTMLAttributes } from "react";

type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "ai";

type StatusBadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: StatusTone;
};

const toneClasses: Record<StatusTone, string> = {
  success: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/20",
  danger: "bg-rose-50 text-rose-800 ring-rose-600/20",
  info: "bg-sky-50 text-sky-800 ring-sky-600/20",
  ai: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  neutral: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

const dotClasses: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  info: "bg-sky-500",
  ai: "bg-indigo-500",
  neutral: "bg-slate-400",
};

function StatusBadge({
  children,
  className = "",
  tone = "neutral",
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${toneClasses[tone]} ${className}`}
      {...props}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 shrink-0 rounded-full ${dotClasses[tone]}`}
      />
      <span>{children}</span>
    </span>
  );
}

export { StatusBadge };
export type { StatusBadgeProps, StatusTone };
