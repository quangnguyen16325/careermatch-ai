import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CircleNotch } from "@phosphor-icons/react";

type ButtonVariant =
  | "primary"
  | "ai"
  | "secondary"
  | "soft"
  | "ghost"
  | "danger";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: "cm-btn-primary focus-visible:outline-emerald-500",
  ai: "cm-btn-ai focus-visible:outline-indigo-500",
  secondary: "cm-btn-secondary focus-visible:outline-emerald-500",
  soft: "cm-btn-soft focus-visible:outline-emerald-500",
  ghost: "cm-btn-ghost focus-visible:outline-slate-400",
  danger: "cm-btn-danger focus-visible:outline-rose-500",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 py-1.5 text-[0.8125rem] rounded-xl",
  md: "min-h-10.5 px-4.5 py-2 text-sm rounded-[0.9rem]",
  lg: "min-h-12 px-6 py-2.5 text-[0.95rem] rounded-full",
};

function Button({
  children,
  className = "",
  disabled,
  icon,
  loading = false,
  size = "md",
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`cm-btn focus-visible:outline-2 focus-visible:outline-offset-2 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled || loading}
      type={type}
      {...props}
    >
      {loading ? (
        <CircleNotch
          size={16}
          weight="bold"
          className="animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

export { Button };
export type { ButtonProps, ButtonSize, ButtonVariant };
