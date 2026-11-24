import { BrandLogo } from "../../../components/brand/BrandLogo";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { StatusBadge } from "../../../components/ui/StatusBadge";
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
    <div className="min-h-screen bg-slate-50 text-slate-950 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-6">
          <a
            href="/"
            aria-label="CareerMatch AI home"
            className="inline-flex min-h-11 flex-col justify-center"
          >
            <BrandLogo compact />
            <span className="mt-1 text-xs text-slate-500">
              Platform operations
            </span>
          </a>
        </div>
        <div className="px-4 pt-6">
          <p className="px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>
          <AdminSectionNavigation
            activeSection={activeSection}
            onNavigate={navigate}
            variant="sidebar"
          />
        </div>
        <div className="mt-auto border-t border-slate-100 p-5">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <span className="grid size-9 place-items-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
              ML
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Mai Le</p>
              <p className="text-xs text-slate-500">Administrator</p>
            </div>
            <ShieldCheck
              className="ml-auto shrink-0 text-emerald-700"
              size={17}
            />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto grid min-h-16 max-w-[96rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6 lg:flex lg:justify-between lg:gap-4 lg:px-8">
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <a href="/" aria-label="CareerMatch AI home" className="min-w-0">
                <BrandLogo compact />
                <span className="block text-[11px] text-slate-500">
                  Admin workspace
                </span>
              </a>
            </div>
            <div className="hidden lg:block">
              <p className="text-xs text-slate-500">Admin workspace</p>
              <p className="font-semibold">{activeSection}</p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <span className="hidden text-sm text-slate-500 sm:inline">
                System status
              </span>
              <StatusBadge className="hidden sm:inline-flex" tone="success">
                Operational
              </StatusBadge>
              <WorkspaceSignOutButton workspace="ADMIN" />
              <button
                aria-controls="admin-section-navigation-mobile"
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle admin navigation"
                className="grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden"
                onClick={() => setMobileMenuOpen((open) => !open)}
                ref={mobileMenuButtonRef}
                type="button"
              >
                <ChevronDown
                  className={`transition ${mobileMenuOpen ? "rotate-180" : ""}`}
                  size={18}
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
