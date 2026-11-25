import { BrandLogo } from "./components/brand/BrandLogo";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight } from "lucide-react";
import "./index.css";
import { JobDiscoveryPage } from "./features/jobs/JobDiscoveryPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="cm-studio-bg flex min-h-screen flex-col text-[#17212c]">
      <header className="cm-glass-header">
        <nav
          aria-label="Job navigation"
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8"
        >
          <a
            className="inline-flex min-h-11 items-center font-semibold"
            href="/"
          >
            <BrandLogo compact />
          </a>
          <div className="flex flex-wrap items-center gap-3">
            <a
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#515b67] transition hover:text-[#007c5a]"
              href="/"
            >
              Home
            </a>
            <a className="action-link" href="/student">
              My workspace
              <ArrowUpRight aria-hidden="true" size={15} />
            </a>
            <a
              className="cm-btn-primary hidden min-h-10 items-center rounded-full px-4 text-sm font-semibold transition sm:inline-flex"
              href="/register"
            >
              Create account
            </a>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="sr-only">CareerMatch jobs</h1>
        <JobDiscoveryPage />
      </main>
    </div>
  </StrictMode>,
);
