import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "article" | "div" | "section";
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
};

const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
} as const;

function Card({
  as: Element = "section",
  children,
  className = "",
  padding = "md",
  interactive = false,
  ...props
}: CardProps) {
  return (
    <Element
      className={`cm-surface-card rounded-[1.375rem] ${interactive ? "cm-surface-card--interactive" : ""} ${paddingClasses[padding]} ${className}`}
      {...props}
    >
      {children}
    </Element>
  );
}

export { Card };
export type { CardProps };
