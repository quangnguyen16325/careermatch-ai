
import { createRoot } from "react-dom/client";

import {
  StudentTokenPage,
  type TokenMode,
} from "../../student/auth/pages/StudentAccountRecoveryPages";

/* =========================================================
   DETERMINE TOKEN PAGE
========================================================= */

function resolveTokenMode(): TokenMode {
  const pathname = window.location.pathname;

  if (pathname.endsWith("/verify-email.html")) {
    return "verify";
  }

  return "reset";
}

/* =========================================================
   APPLICATION ENTRY
========================================================= */

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error(
    'CareerMatch AI: Missing root element "#root".',
  );
}

const mode = resolveTokenMode();

createRoot(rootElement).render(
  <StudentTokenPage mode={mode} />,
);
