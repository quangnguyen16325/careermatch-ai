import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { AccountRecoveryPage } from "./features/auth/AccountRecoveryPage";
import { resolveAuthRoute } from "./features/auth/authRoute";

import { StudentRecoveryPage } from "./features/student/auth/pages/StudentAccountRecoveryPages";

const student = new URLSearchParams(window.location.search).get("workspace") === "student";
const route = resolveAuthRoute(window.location.pathname);
const mode = route === "resend-verification" ? "resend-verification" : "forgot-password";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {student ? <StudentRecoveryPage mode={mode === "resend-verification" ? "resend" : "forgot"} /> : <AccountRecoveryPage mode={mode} />}
  </StrictMode>,
);
