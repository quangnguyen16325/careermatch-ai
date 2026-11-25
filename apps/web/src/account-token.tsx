import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { AccountTokenPage } from "./features/auth/AccountTokenPage";
import { resolveAuthRoute } from "./features/auth/authRoute";
import { takeAccountTokenFromCurrentUrl } from "./features/auth/accountTokenUrl";

import { StudentTokenPage } from "./features/student/auth/pages/StudentAccountRecoveryPages";

const student = new URLSearchParams(window.location.search).get("workspace") === "student";
const route = resolveAuthRoute(window.location.pathname);
const mode = route === "verify-email" ? "verify-email" : "reset-password";
const token = takeAccountTokenFromCurrentUrl();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {student ? <StudentTokenPage mode={mode === "verify-email" ? "verify" : "reset"} token={token} /> : <AccountTokenPage mode={mode} token={token} />}
  </StrictMode>,
);
