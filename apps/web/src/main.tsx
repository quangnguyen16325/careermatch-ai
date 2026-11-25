import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AccountRecoveryPage } from "./features/auth/AccountRecoveryPage";
import { AccountTokenPage } from "./features/auth/AccountTokenPage";
import { resolveAuthRoute } from "./features/auth/authRoute";
import { takeAccountTokenFromCurrentUrl } from "./features/auth/accountTokenUrl";
import { SignInPage } from "./features/auth/SignInPage";

const route = resolveAuthRoute(window.location.pathname);
const page = route === "forgot-password" || route === "resend-verification"
  ? <AccountRecoveryPage mode={route} />
  : route === "verify-email" || route === "reset-password"
    ? <AccountTokenPage mode={route} token={takeAccountTokenFromCurrentUrl()} />
    : route === "sign-in"
      ? <SignInPage />
      : <App />;

createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>);
