import { useId, useRef, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  FileText,
  Menu,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
import { HeaderNotificationBell } from "../notifications/HeaderNotificationBell";
import type { StudentNotificationsController } from "../notifications/useStudentNotifications";
import "../student-workspace.css";

const navGroups = [
  {
    title: "Career & AI",
    items: [
      { id: "profile", label: "My profile", Icon: UserRound },
      { id: "cvs", label: "My CVs & AI", Icon: FileText },
    ],
  },
  {
    title: "Job Search",
    items: [
      { id: "recommendations", label: "AI Matches", Icon: Sparkles },
      { id: "jobs", label: "Find jobs", Icon: Search },
      { id: "saved-jobs", label: "Saved jobs", Icon: Bookmark },
      { id: "applications", label: "My applications", Icon: BriefcaseBusiness },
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
            {group.items.map(({ id, label, Icon }) => {
              const href = `/student?section=${id}`;
              return (
                <li key={id}>
                  <a
                    href={href}
                    aria-current={section === id ? "page" : undefined}
                    className="cm-nav-link"
                    onClick={(event) => handleNavClick(event, href)}
                  >
                    <Icon size={17} aria-hidden="true" />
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
    <div className="cm-studio-bg cm-student-shell text-[#17212c]">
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
              <Menu size={19} aria-hidden="true" />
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
            <span className="hidden rounded-full border border-[#d6e4de] bg-[#eef7f3] px-2.5 py-0.5 text-xs font-semibold text-[#006b4e] sm:inline-flex">
              Student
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
              <Sparkles size={14} aria-hidden="true" /> AI Assistant
            </p>
            <p className="cm-sidebar-tip__copy">
              {section === "cvs"
                ? "Confirm extracted CV skills to unlock sharper job rankings."
                : "Analyze your CV to extract skills and get AI job coaching."}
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
              {section === "cvs" ? "Explore AI matches" : "Analyze your CV"}
              <ArrowRight size={13} aria-hidden="true" />
            </a>
          </div>
        </aside>

        <main id="student-content" className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
