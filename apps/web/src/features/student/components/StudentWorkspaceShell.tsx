import { BrandLogo } from "../../../components/brand/BrandLogo";
import type { ReactNode } from "react";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
const sections = [
  ["profile", "My profile"],
  ["cvs", "My CVs"],
  ["jobs", "Find jobs"],
  ["recommendations", "Recommended jobs"],
  ["saved-jobs", "Saved jobs"],
  ["applications", "My applications"],
  ["notifications", "Notifications"],
] as const;
export function StudentWorkspaceShell({
  children,
  section = "profile",
  notificationUnreadCount = 0,
}: {
  children: ReactNode;
  section?: string;
  notificationUnreadCount?: number;
}) {
  return (
    <div className="cm-studio-bg min-h-screen text-[#17212c]">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4"
        href="#student-content"
      >
        Skip to content
      </a>
      <header className="cm-glass-header">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a
            href="/"
            className="inline-flex min-h-11 items-center text-lg font-semibold"
          >
            <BrandLogo compact />
          </a>
          <div className="flex items-center gap-4">
            <span className="rounded-full border border-[#d6e4de] bg-[#eef7f3] px-3 py-1 text-xs font-semibold text-[#006b4e]">
              Student workspace
            </span>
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
                href={`/student?section=${id}`}
                aria-current={section === id ? "page" : undefined}
                aria-label={
                  id === "notifications" && notificationUnreadCount > 0
                    ? `${label}, ${notificationUnreadCount} unread`
                    : label
                }
                className={`inline-flex min-h-12 items-center rounded-xl px-4 text-sm font-semibold transition ${section === id ? "border border-[#bfe0d0] bg-[#e9f6ef] text-[#06573f] shadow-xs" : "text-slate-600 hover:bg-white/80 hover:text-[#17212c]"}`}
              >
                {label}
                {id === "notifications" && notificationUnreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-[#2563EB] px-1.5 py-0.5 text-xs font-bold leading-4 text-white"
                  >
                    {notificationUnreadCount > 99
                      ? "99+"
                      : notificationUnreadCount}
                  </span>
                )}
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
