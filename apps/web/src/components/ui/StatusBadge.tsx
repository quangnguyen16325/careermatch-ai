import { useUiCopy } from "../../shared/i18n/uiCopy";
import type { HTMLAttributes } from "react";

type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "ai";

type StatusBadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: StatusTone;
};

const dotClasses: Record<StatusTone, string> = {
  success: "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)]",
  warning: "bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.2)]",
  danger: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.2)]",
  info: "bg-sky-500 shadow-[0_0_0_3px_rgba(14,165,233,0.2)]",
  ai: "bg-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.22)]",
  neutral: "bg-slate-400",
};

function StatusBadge({
  children,
  className = "",
  tone = "neutral",
  ...props
}: StatusBadgeProps) {
  const ui = useUiCopy();
  return (
    <span
      className={`cm-badge cm-badge--${tone} ${className}`}
      {...props}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 shrink-0 rounded-full ${dotClasses[tone]}`}
      />
      <span>{typeof children === "string" ? ui(children) : children}</span>
    </span>
  );
}

export { StatusBadge };
export type { StatusBadgeProps, StatusTone };
