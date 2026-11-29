import { useUiCopy } from "./shared/i18n/uiCopy";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight } from "@phosphor-icons/react";
import "./index.css";
import { BrandLogo } from "./components/brand/BrandLogo";
import { PreferencesControls } from "./components/ui/PreferencesControls";
import { JobDiscoveryPage } from "./features/jobs/JobDiscoveryPage";
import { useI18n } from "./shared/i18n";

function PublicJobsShell() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  return (
    <div className="cm-studio-bg flex min-h-screen flex-col text-[var(--cm-ink)]">
      <header className="cm-glass-header">
        <nav
          aria-label={ui("Job navigation")}
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8"
        >
          <a
            className="inline-flex min-h-11 items-center font-semibold"
            href="/"
          >
            <BrandLogo compact />
          </a>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <PreferencesControls compact />
            <a
              className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-[var(--cm-muted)] transition hover:text-[var(--cm-accent)]"
              href="/"
            >
              {tx("Home", "Trang chủ")}
            </a>
            <a className="action-link" href="/student">
              {tx("My workspace", "Không gian của tôi")}
              <ArrowUpRight aria-hidden="true" size={15} weight="bold" />
            </a>
            <a
              className="cm-btn cm-btn-primary hidden min-h-10 items-center rounded-full px-4.5 text-sm sm:inline-flex"
              href="/register"
            >
              {tx("Create account", "Tạo tài khoản")}
            </a>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="sr-only">{ui("CareerMatch jobs")}</h1>
        <JobDiscoveryPage />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PublicJobsShell />
  </StrictMode>,
);
