import type { ReactNode } from "react";

type WorkspaceLayoutProps = {
  children: ReactNode;
  header?: ReactNode;
  className?: string;
};

function WorkspaceLayout({
  children,
  className = "",
  header,
}: WorkspaceLayoutProps) {
  return (
    <div className="cm-employer-bg min-h-screen text-[var(--cm-ink)]">
      {header ? <header className="cm-glass-header">{header}</header> : null}
      <main
        className={`cm-animate-in mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 ${className}`}
      >
        {children}
      </main>
    </div>
  );
}

export { WorkspaceLayout };
export type { WorkspaceLayoutProps };
