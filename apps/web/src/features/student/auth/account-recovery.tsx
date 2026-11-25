
import { createRoot } from "react-dom/client";

import {
  StudentRecoveryPage,
  type RecoveryMode,
} from "./pages/StudentAccountRecoveryPages";
import { resolveAuthRoute } from "../../auth/authRoute";

/* =========================================================
   DETERMINE RECOVERY PAGE
========================================================= */

function resolveRecoveryMode(): RecoveryMode {
  const pathname = window.location.pathname;

  if (resolveAuthRoute(pathname) === "resend-verification") {
    return "resend";
  }

  return "forgot";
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

const mode = resolveRecoveryMode();

createRoot(rootElement).render(
  <StudentRecoveryPage mode={mode} />,
);
