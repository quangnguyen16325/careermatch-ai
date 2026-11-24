import { BrandLogo } from "../../../components/brand/BrandLogo";
import type { ReactNode } from "react";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
const sections = [
  ["profile", "My profile"],
  ["cvs", "My CVs"],
  ["jobs", "Find jobs"],
] as const;
export function StudentWorkspaceShell({
  children,
  section = "profile",
}: {
  children: ReactNode;
  section?: string;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4"
        href="#student-content"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a
            href="/"
            className="inline-flex min-h-11 items-center text-lg font-semibold"
          >
            <BrandLogo compact />
          </a>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">Student workspace</span>
            <WorkspaceSignOutButton workspace="STUDENT" />
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-7 sm:px-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:py-10">
        <aside>
          <p className="mb-4 text-sm font-semibold text-slate-600">
            Your career workspace
          </p>
          <nav
            aria-label="Student navigation"
            className="flex flex-wrap gap-2 lg:flex-col"
          >
            {sections.map(([id, label]) => (
              <a
                key={id}
                href={`/student.html?section=${id}`}
                aria-current={section === id ? "page" : undefined}
                className={`inline-flex min-h-12 items-center rounded-xl px-4 text-sm font-semibold ${section === id ? "bg-emerald-100 text-emerald-950" : "text-slate-600 hover:bg-slate-200"}`}
              >
                {label}
              </a>
            ))}
          </nav>
        </aside>
        <main id="student-content" className="min-w-0">
          <h1 className="mb-6 text-sm font-semibold text-slate-600">
            Student workspace
          </h1>
          {children}
        </main>
      </div>
    </div>
  );
}
