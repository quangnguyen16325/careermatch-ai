import {
  Briefcase,
  Buildings,
  CalendarCheck,
  UsersThree,
} from "@phosphor-icons/react";
import { BrandLogo } from "../../../components/brand/BrandLogo";
import { WorkspaceSignOutButton } from "../../auth/WorkspaceSignOutButton";
import {
  employerNavigation,
  getEmployerActiveNavigationItem,
} from "./employerNavigation";

type EmployerWorkspaceHeaderProps = {
  companyName?: string;
};

const navConfig = {
  company: {
    Icon: Buildings,
    badge: "cm-icon-badge--emerald",
    active:
      "border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 shadow-2xs",
  },
  applicants: {
    Icon: UsersThree,
    badge: "cm-icon-badge--violet",
    active:
      "border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-900 shadow-2xs",
  },
  interviews: {
    Icon: CalendarCheck,
    badge: "cm-icon-badge--teal",
    active:
      "border-teal-200 bg-gradient-to-r from-teal-50 to-sky-50 text-teal-900 shadow-2xs",
  },
} as const;

function EmployerWorkspaceHeader({
  companyName = "Your company",
}: EmployerWorkspaceHeaderProps) {
  const activeItem = getEmployerActiveNavigationItem(window.location.pathname);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <a
            aria-label="CareerMatch AI home"
            className="flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
            href="/"
          >
            <BrandLogo compact />
          </a>
          <span className="hidden items-center gap-1.5 rounded-full border border-indigo-200/90 bg-gradient-to-r from-indigo-50 via-teal-50 to-emerald-50 px-3 py-1 text-xs font-bold text-indigo-900 shadow-2xs sm:inline-flex">
            <Briefcase
              size={14}
              weight="duotone"
              className="text-indigo-600"
              aria-hidden="true"
            />
            Employer Hub
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-2 rounded-full border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 lg:hidden">
          <Buildings
            className="shrink-0 text-emerald-600"
            size={15}
            weight="duotone"
            aria-hidden="true"
          />
          <span className="max-w-32 truncate sm:max-w-none">{companyName}</span>
        </div>
      </div>

      <nav aria-label="Employer workspace" className="flex flex-wrap gap-2">
        {employerNavigation.map((item) => {
          const isActive = activeItem?.id === item.id;
          const cfg =
            item.id === "applicants"
              ? navConfig.applicants
              : item.id === "company"
                ? navConfig.company
                : navConfig.interviews;
          const Icon = cfg.Icon;

          return (
            <a
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                isActive
                  ? cfg.active
                  : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-white/90 hover:text-slate-950"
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
              <span>{item.label}</span>
            </a>
          );
        })}
      </nav>

      <div className="flex min-w-0 items-center justify-end gap-3">
        <div className="hidden min-w-0 items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs lg:flex">
          <Buildings
            aria-hidden="true"
            size={15}
            weight="duotone"
            className="shrink-0 text-emerald-600"
          />
          <span className="max-w-44 truncate">{companyName}</span>
        </div>
        <WorkspaceSignOutButton workspace="EMPLOYER" />
      </div>
    </div>
  );
}

export { EmployerWorkspaceHeader };
