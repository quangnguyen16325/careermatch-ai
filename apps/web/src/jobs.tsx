import { BrandLogo } from "./components/brand/BrandLogo";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { JobDiscoveryPage } from "./features/jobs/JobDiscoveryPage";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <nav
          aria-label="Job navigation"
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4"
        >
          <a className="min-h-11 content-center font-semibold" href="/">
            <BrandLogo compact />
          </a>
          <a className="action-link" href="/student.html">
            My workspace
          </a>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-10">
        <h1 className="sr-only">CareerMatch jobs</h1>
        <JobDiscoveryPage />
      </main>
    </div>
  </StrictMode>,
);
