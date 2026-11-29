import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "ai" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: "cm-btn-primary focus-visible:outline-emerald-600",
  ai: "cm-btn-ai focus-visible:outline-indigo-600",
  secondary: "cm-btn-secondary focus-visible:outline-slate-400",
  ghost:
    "text-slate-700 hover:bg-slate-100/90 hover:text-slate-950 focus-visible:outline-slate-400",
  danger: "cm-btn-danger focus-visible:outline-rose-500",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 py-1.5 text-sm rounded-xl",
  md: "min-h-10 px-4 py-2 text-sm rounded-xl",
  lg: "min-h-12 px-5 py-2.5 text-base rounded-full",
};

function Button({
  children,
  className = "",
  icon,
  size = "md",
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center gap-2 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      type={type}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export { Button };
export type { ButtonProps, ButtonSize, ButtonVariant };
