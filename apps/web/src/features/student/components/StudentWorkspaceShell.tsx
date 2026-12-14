import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useId, useRef, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  BookmarkSimple,
  Briefcase,
  Compass,
  FileText,
  GraduationCap,
  List,
  RocketLaunch,
  Scales,
  Sparkle,
  UserCircle,
} from "@phosphor-icons/react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { PreferencesControls } from "../../../components/ui/PreferencesControls";
import { useI18n, type TranslationKey } from "../../../shared/i18n";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
import { HeaderNotificationBell } from "../notifications/HeaderNotificationBell";
import type { StudentNotificationsController } from "../notifications/useStudentNotifications";
import "../student-workspace.css";

const navGroups: readonly {
  titleKey: TranslationKey;
  items: readonly {
    id: string;
    labelKey: TranslationKey;
    Icon: typeof UserCircle;
    tone: "emerald" | "violet" | "sky" | "amber" | "teal";
  }[];
}[] = [
  {
    titleKey: "student.group.careerAi",
    items: [
      { id: "profile", labelKey: "student.nav.profile", Icon: UserCircle, tone: "emerald" },
      { id: "cvs", labelKey: "student.nav.cvs", Icon: FileText, tone: "violet" },
    ],
  },
  {
    titleKey: "student.group.jobSearch",
    items: [
      { id: "recommendations", labelKey: "student.nav.recommendations", Icon: Sparkle, tone: "violet" },
      { id: "jobs", labelKey: "student.nav.jobs", Icon: Compass, tone: "sky" },
      { id: "saved-jobs", labelKey: "student.nav.savedJobs", Icon: BookmarkSimple, tone: "amber" },
      { id: "compare", labelKey: "student.nav.compare", Icon: Scales, tone: "teal" },
      { id: "startup-hub", labelKey: "student.nav.startupHub", Icon: RocketLaunch, tone: "emerald" },
      { id: "applications", labelKey: "student.nav.applications", Icon: Briefcase, tone: "teal" },
    ],
  },
];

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
  const ui = useUiCopy();
  const { t } = useI18n();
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
        <div key={group.titleKey} className="cm-nav-group">
          <p className="cm-nav-group__label">{t(group.titleKey)}</p>
          <ul className="cm-nav-list">
            {group.items.map(({ id, labelKey, Icon, tone }) => {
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
                    <span>{t(labelKey)}</span>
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
    <div className="cm-studio-bg cm-student-shell">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--cm-surface)] focus:px-4 focus:py-2 focus:text-[var(--cm-ink)] focus:shadow-lg"
        href="#student-content"
      >
        {t("common.skipToContent")}
      </a>

      <header className="cm-student-header">
        <div className="cm-student-header__inner">
          <div className="cm-student-header__left">
            <button
              type="button"
              className="cm-student-icon-btn cm-mobile-menu-btn"
              aria-label={t("student.openMenu")}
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
            <span className="cm-badge cm-badge--success hidden sm:inline-flex">
              <GraduationCap size={14} weight="duotone" aria-hidden="true" />
              {t("student.badge")}
            </span>
          </div>

          <div className="cm-student-header__right">
            <PreferencesControls />
            <HeaderNotificationBell
              notifications={notifications}
              isNotificationsPage={section === "notifications"}
              onNavigate={onNavigate}
            />
            <span className="cm-student-header__divider hidden sm:inline-block" aria-hidden="true" />
            <WorkspaceSignOutButton workspace="STUDENT" />
          </div>
        </div>
      </header>

      <div className="cm-student-body">
        <aside className="cm-student-sidebar" aria-label={ui("Workspace sidebar")}>
          {renderNavGroups("Student navigation")}

          <div className="cm-sidebar-tip">
            <p className="cm-sidebar-tip__title">
              <Sparkle size={16} weight="duotone" aria-hidden="true" />
              <span>{t("student.coach.title")}</span>
            </p>
            <p className="cm-sidebar-tip__copy">
              {section === "cvs"
                ? t("student.coach.copyCvs")
                : t("student.coach.copyDefault")}
            </p>
            <a
              href={
                section === "cvs"
                  ? "/student?section=recommendations"
                  : "/student?section=cvs"
              }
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
              <span>
                {section === "cvs"
                  ? t("student.coach.ctaCvs")
                  : t("student.coach.ctaDefault")}
              </span>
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
