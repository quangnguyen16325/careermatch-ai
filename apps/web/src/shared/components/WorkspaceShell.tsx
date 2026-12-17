import { BrandLogo } from "../../components/brand/BrandLogo";
import type { ReactNode } from "react";

type WorkspaceShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

function WorkspaceShell({
  title,
  description,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="cm-studio-bg min-h-screen text-[#17212c]">
      <header className="cm-glass-header">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="/" className="min-h-11 content-center font-semibold">
            <BrandLogo compact />
          </a>

          <span className="rounded-full border border-[#d6e4de] bg-[#eef7f3] px-3 py-1 text-xs font-semibold text-[#006b4e]">
            {title}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#17212c] sm:text-3xl">
            {title}
          </h1>

          {description && (
            <p className="mt-2 text-sm text-[#5c6672]">{description}</p>
          )}
        </div>

        {children}
      </main>
    </div>
  );
}

export { WorkspaceShell };
