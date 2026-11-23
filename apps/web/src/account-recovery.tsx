import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { AccountRecoveryPage } from "./features/auth/AccountRecoveryPage";
import { resolveAuthRoute } from "./features/auth/authRoute";

const route = resolveAuthRoute(window.location.pathname);
const mode = route === "resend-verification" ? "resend-verification" : "forgot-password";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccountRecoveryPage mode={mode} />
  </StrictMode>,
);
