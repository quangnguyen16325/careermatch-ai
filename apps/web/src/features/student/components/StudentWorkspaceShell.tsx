import { useId, useRef, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  BookmarkSimple,
  Briefcase,
  Compass,
  FileText,
  GraduationCap,
  List,
  Sparkle,
  UserCircle,
} from "@phosphor-icons/react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
import { HeaderNotificationBell } from "../notifications/HeaderNotificationBell";
import type { StudentNotificationsController } from "../notifications/useStudentNotifications";
import "../student-workspace.css";

const navGroups = [
  {
    title: "Career & AI",
    items: [
      { id: "profile", label: "My profile", Icon: UserCircle, tone: "emerald" },
      { id: "cvs", label: "My CVs & AI", Icon: FileText, tone: "violet" },
    ],
  },
  {
    title: "Job Search",
    items: [
      { id: "recommendations", label: "AI Matches", Icon: Sparkle, tone: "violet" },
      { id: "jobs", label: "Find jobs", Icon: Compass, tone: "sky" },
      { id: "saved-jobs", label: "Saved jobs", Icon: BookmarkSimple, tone: "amber" },
      { id: "applications", label: "My applications", Icon: Briefcase, tone: "teal" },
    ],
  },
] as const;

type StudentWorkspaceShellProps = {
  children: ReactNode;
  section?: string;
  notifications: StudentNotificationsController;
  onNavigate: (href: string) => void;
};

export function StudentWorkspaceShell({
  children,
  section = "profile",
  notifications,
  onNavigate,
}: StudentWorkspaceShellProps) {
  const mobileNavId = `student-mobile-nav-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const mobileNavRef = useRef<HTMLDivElement>(null);

  function closeMobileNav() {
    const el = mobileNavRef.current;
    if (el && typeof el.hidePopover === "function") {
      try {
        el.hidePopover();
      } catch {
        // Already closed
      }
    }
  }

  function handleNavClick(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      event.button === 0
    ) {
      event.preventDefault();
      closeMobileNav();
      onNavigate(href);
    }
  }

  const renderNavGroups = (ariaLabel: string) => (
    <nav aria-label={ariaLabel} className="space-y-4">
      {navGroups.map((group) => (
        <div key={group.title} className="cm-nav-group">
          <p className="cm-nav-group__label">{group.title}</p>
          <ul className="cm-nav-list">
            {group.items.map(({ id, label, Icon, tone }) => {
              const href = `/student?section=${id}`;
              return (
                <li key={id}>
                  <a
                    href={href}
                    aria-current={section === id ? "page" : undefined}
                    data-tone={tone}
                    className="cm-nav-link"
                    onClick={(event) => handleNavClick(event, href)}
                  >
                    <span
                      className={`cm-nav-link__icon cm-icon-badge cm-icon-badge--${tone}`}
                      aria-hidden="true"
                    >
                      <Icon size={17} weight="duotone" />
                    </span>
                    <span>{label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="cm-studio-bg cm-student-shell text-slate-900">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg"
        href="#student-content"
      >
        Skip to content
      </a>

      <header className="cm-student-header">
        <div className="cm-student-header__inner">
          <div className="cm-student-header__left">
            <button
              type="button"
              className="cm-student-icon-btn cm-mobile-menu-btn"
              aria-label="Open workspace menu"
              aria-controls={mobileNavId}
              {...({ popovertarget: mobileNavId, popovertargetaction: "toggle" } as Record<string, string>)}
            >
              <List size={20} weight="bold" aria-hidden="true" />
            </button>

            <div
              ref={mobileNavRef}
              id={mobileNavId}
              className="cm-mobile-nav-popover"
              {...({ popover: "auto" } as Record<string, string>)}
            >
              {renderNavGroups("Mobile student navigation")}
            </div>

            <a
              href="/"
              className="inline-flex min-h-11 items-center text-lg font-semibold"
            >
              <BrandLogo compact />
            </a>
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/90 bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 px-3 py-1 text-xs font-bold text-emerald-800 shadow-2xs sm:inline-flex">
              <GraduationCap size={14} weight="duotone" className="text-emerald-600" aria-hidden="true" />
              Student Studio
            </span>
          </div>

          <div className="cm-student-header__right">
            <HeaderNotificationBell
              notifications={notifications}
              isNotificationsPage={section === "notifications"}
              onNavigate={onNavigate}
            />
            <span className="cm-student-header__divider" aria-hidden="true" />
            <WorkspaceSignOutButton workspace="STUDENT" />
          </div>
        </div>
      </header>

      <div className="cm-student-body">
        <aside className="cm-student-sidebar" aria-label="Workspace sidebar">
          {renderNavGroups("Student navigation")}

          <div className="cm-sidebar-tip">
            <p className="cm-sidebar-tip__title">
              <Sparkle size={16} weight="duotone" aria-hidden="true" />
              <span>AI Career Coach</span>
            </p>
            <p className="cm-sidebar-tip__copy">
              {section === "cvs"
                ? "Confirm extracted CV skills to unlock sharper hybrid job rankings."
                : "Analyze your CV to extract skills and unlock personalized AI job coaching."}
            </p>
            <a
              href={section === "cvs" ? "/student?section=recommendations" : "/student?section=cvs"}
              className="cm-sidebar-tip__cta"
              onClick={(event) =>
                handleNavClick(
                  event,
                  section === "cvs"
                    ? "/student?section=recommendations"
                    : "/student?section=cvs",
                )
              }
            >
              <span>{section === "cvs" ? "Explore AI matches" : "Analyze your CV"}</span>
              <ArrowRight size={14} weight="bold" aria-hidden="true" />
            </a>
          </div>
        </aside>

        <main id="student-content" className="cm-animate-in min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
