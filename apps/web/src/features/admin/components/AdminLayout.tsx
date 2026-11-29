import { useUiCopy } from "../../../shared/i18n/uiCopy";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { CaretDown, ShieldCheck } from "@phosphor-icons/react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { PreferencesControls } from "../../../components/ui/PreferencesControls";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { useI18n } from "../../../shared/i18n";
import { AdminSectionNavigation } from "./AdminSectionNavigation";
import type { AdminSection } from "../types";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";

type AdminLayoutProps = {
  activeSection: AdminSection;
  children: ReactNode;
  onNavigate: (section: AdminSection) => void;
};

function AdminLayout({
  activeSection,
  children,
  onNavigate,
}: AdminLayoutProps) {
  const ui = useUiCopy();
  const { t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  function navigate(section: AdminSection, returnFocusToMenuButton = false) {
    onNavigate(section);
    if (returnFocusToMenuButton) {
      setMobileMenuOpen(false);
      mobileMenuButtonRef.current?.focus();
    }
  }

  return (
    <div className="min-h-screen bg-[var(--cm-paper)] text-[var(--cm-ink)] lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-[var(--cm-line)] bg-[var(--cm-surface)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:self-start lg:flex-col">
        <div className="flex h-20 shrink-0 items-center gap-3 border-b border-[var(--cm-line)] px-6">
          <a
            href="/"
            aria-label={ui("CareerMatch AI home")}
            className="inline-flex min-h-11 flex-col justify-center"
          >
            <BrandLogo compact />
            <span className="mt-1 text-xs text-[var(--cm-muted)]">
              {t("admin.operations")}
            </span>
          </a>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6">
          <p className="px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--cm-subtle)]">
            {ui("Workspace")}
          </p>
          <AdminSectionNavigation
            activeSection={activeSection}
            onNavigate={navigate}
            variant="sidebar"
          />
        </div>
        <div className="mt-auto shrink-0 border-t border-[var(--cm-line)] p-5">
          <div className="flex items-center gap-3 rounded-xl bg-[var(--cm-surface-2)] p-3">
            <span className="grid size-9 place-items-center rounded-full bg-[var(--cm-accent-soft)] text-xs font-bold text-[var(--cm-accent-ink)]">
              ML
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Mai Le</p>
              <p className="text-xs text-[var(--cm-muted)]">{t("admin.role")}</p>
            </div>
            <ShieldCheck
              className="ml-auto shrink-0 text-[var(--cm-accent)]"
              size={18}
              weight="duotone"
            />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="cm-glass-header">
          <div className="mx-auto grid min-h-16 max-w-[96rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6 lg:flex lg:justify-between lg:gap-4 lg:px-8">
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <a href="/" aria-label={ui("CareerMatch AI home")} className="min-w-0">
                <BrandLogo compact />
                <span className="block text-[11px] text-[var(--cm-muted)]">
                  {t("admin.workspace")}
                </span>
              </a>
            </div>
            <div className="hidden lg:block">
              <p className="text-xs text-[var(--cm-muted)]">{t("admin.workspace")}</p>
              <p className="font-semibold">{ui(activeSection)}</p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <span className="hidden text-sm text-[var(--cm-muted)] xl:inline">
                {t("admin.systemStatus")}
              </span>
              <StatusBadge className="hidden sm:inline-flex" tone="success">
                {t("admin.operational")}
              </StatusBadge>
              <PreferencesControls compact />
              <WorkspaceSignOutButton workspace="ADMIN" />
              <button
                aria-controls="admin-section-navigation-mobile"
                aria-expanded={mobileMenuOpen}
                aria-label={ui("Toggle admin navigation")}
                className="cm-student-icon-btn lg:hidden"
                onClick={() => setMobileMenuOpen((open) => !open)}
                ref={mobileMenuButtonRef}
                type="button"
              >
                <CaretDown
                  className={`transition ${mobileMenuOpen ? "rotate-180" : ""}`}
                  size={18}
                  weight="bold"
                />
              </button>
            </div>
          </div>
          <div hidden={!mobileMenuOpen} id="admin-section-navigation-mobile">
            <AdminSectionNavigation
              activeSection={activeSection}
              onNavigate={(section) => navigate(section, true)}
              variant="mobile"
            />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[96rem] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export { AdminLayout };
