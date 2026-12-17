import { useUiCopy } from "../../../shared/i18n/uiCopy";
import {
  Briefcase,
  Buildings,
  CalendarCheck,
  UsersThree,
} from "@phosphor-icons/react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { PreferencesControls } from "../../../components/ui/PreferencesControls";
import { useI18n, type TranslationKey } from "../../../shared/i18n";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
import {
  employerNavigation,
  getEmployerActiveNavigationItem,
} from "./employerNavigation";

const navConfig: Record<
  string,
  {
    Icon: typeof Buildings;
    badge: string;
    labelKey: TranslationKey;
    active: string;
  }
> = {
  company: {
    Icon: Buildings,
    badge: "cm-icon-badge--emerald",
    labelKey: "employer.nav.company",
    active:
      "border-[var(--cm-accent-border)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent-ink)] shadow-2xs",
  },
  applicants: {
    Icon: UsersThree,
    badge: "cm-icon-badge--violet",
    labelKey: "employer.nav.applicants",
    active:
      "border-[var(--cm-ai-border)] bg-[var(--cm-ai-soft)] text-[var(--cm-ai-strong)] shadow-2xs",
  },
  interviews: {
    Icon: CalendarCheck,
    badge: "cm-icon-badge--teal",
    labelKey: "employer.nav.interviews",
    active:
      "border-[var(--cm-teal-border)] bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] shadow-2xs",
  },
};

function EmployerWorkspaceHeader() {
  const ui = useUiCopy();
  const { t } = useI18n();
  const activeItem = getEmployerActiveNavigationItem(window.location.pathname);

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-3">
          <a
            aria-label={ui("CareerMatch AI home")}
            className="flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
            href="/"
          >
            <BrandLogo compact />
          </a>
          <span className="cm-badge cm-badge--ai hidden sm:inline-flex">
            <Briefcase size={14} weight="duotone" aria-hidden="true" />
            {t("employer.badge")}
          </span>
        </div>


      </div>

      <nav aria-label={ui("Employer workspace")} className="col-span-2 row-start-2 flex min-w-0 flex-wrap gap-2 border-t border-[var(--cm-line)] pt-3">
        {employerNavigation.map((item) => {
          const isActive = activeItem?.id === item.id;
          const cfg = navConfig[item.id] ?? navConfig.interviews;
          const Icon = cfg.Icon;

          return (
            <a
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                isActive
                  ? cfg.active
                  : "border-transparent text-[var(--cm-muted)] hover:border-[var(--cm-line)] hover:bg-[var(--cm-surface)] hover:text-[var(--cm-ink)]"
              }`}
              href={item.href}
              key={item.id}
            >
              <span
                className={`cm-icon-badge size-7 rounded-lg ${cfg.badge}`}
                aria-hidden="true"
              >
                <Icon size={16} weight="duotone" />
              </span>
              <span>{t(cfg.labelKey)}</span>
            </a>
          );
        })}
      </nav>

      <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-2 sm:gap-3">
        <PreferencesControls compact />
        <WorkspaceSignOutButton workspace="EMPLOYER" />
      </div>
    </div>
  );
}

export { EmployerWorkspaceHeader };
