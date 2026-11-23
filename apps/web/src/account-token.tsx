import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { AccountTokenPage } from "./features/auth/AccountTokenPage";
import { resolveAuthRoute } from "./features/auth/authRoute";
import { takeAccountTokenFromCurrentUrl } from "./features/auth/accountTokenUrl";

const route = resolveAuthRoute(window.location.pathname);
const mode = route === "verify-email" ? "verify-email" : "reset-password";
const token = takeAccountTokenFromCurrentUrl();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccountTokenPage mode={mode} token={token} />
  </StrictMode>,
);
