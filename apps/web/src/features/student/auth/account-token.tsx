
import { createRoot } from "react-dom/client";

import {
  StudentTokenPage,
  type TokenMode,
} from "../../student/auth/pages/StudentAccountRecoveryPages";

import { resolveAuthRoute } from "../../auth/authRoute";
import { takeAccountTokenFromCurrentUrl } from "../../auth/accountTokenUrl";

/* =========================================================
   DETERMINE TOKEN PAGE
========================================================= */

function resolveTokenMode(): TokenMode {
  const pathname = window.location.pathname;

  if (resolveAuthRoute(pathname) === "verify-email") {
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
const token = takeAccountTokenFromCurrentUrl();

createRoot(rootElement).render(
  <StudentTokenPage mode={mode} token={token} />,
);
