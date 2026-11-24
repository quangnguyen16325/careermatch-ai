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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a
            href="/"
            className="text-lg font-bold tracking-tight text-blue-900"
          >
            <BrandLogo compact />
          </a>

          <span className="text-sm font-medium text-slate-600">
            {title}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">
            {title}
          </h1>

          {description && (
            <p className="mt-2 text-sm text-slate-600">
              {description}
            </p>
          )}
        </div>

        {children}
      </main>
    </div>
  );
}

export { WorkspaceShell };
