import { useUiCopy } from "../../shared/i18n/uiCopy";
import { BrandLogo } from "../../components/brand/BrandLogo";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, LoaderCircle, LockKeyhole, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { isSigningOut } from "../auth/sessionLifecycle";
import { getWorkspaceSession } from "../auth/workspaceSession";
import type { WorkspaceSessionResult } from "../auth/workspaceSession";
import { canAccessWorkspace } from "./roleAccess";
import type { WorkspaceRole } from "./types";

type RoleProtectedLayoutProps = {
  children: ReactNode;
  requiredRole: WorkspaceRole;
};

function RoleProtectedLayout({ children, requiredRole }: RoleProtectedLayoutProps) {
  const ui = useUiCopy();
  const [session, setSession] = useState<WorkspaceSessionResult | { status: "loading" }>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const redirectToSignIn = useCallback(() => {
    if (isSigningOut()) return;
    window.location.replace(`/sign-in?workspace=${requiredRole}`);
  }, [requiredRole]);

  useEffect(() => {
    let isCurrent = true;

    void getWorkspaceSession().then((result) => {
      if (!isCurrent) return;
      if (result.status === "unauthenticated") {
        redirectToSignIn();
        return;
      }
      setSession(result);
    });

    return () => {
      isCurrent = false;
    };
  }, [attempt, redirectToSignIn]);

  useEffect(() => {
    const onSessionExpired = () => redirectToSignIn();
    window.addEventListener("workspace:session-expired", onSessionExpired);
    return () => window.removeEventListener("workspace:session-expired", onSessionExpired);
  }, [redirectToSignIn]);

  useEffect(() => {
    function reloadRestoredWorkspace(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }

    function revalidateOnFocus() {
      // Keep the current form mounted during revalidation so switching windows
      // does not discard unsaved edits. Invalid results still hide or redirect.
      setAttempt((current) => current + 1);
    }

    window.addEventListener("pageshow", reloadRestoredWorkspace);
    window.addEventListener("focus", revalidateOnFocus);
    return () => {
      window.removeEventListener("pageshow", reloadRestoredWorkspace);
      window.removeEventListener("focus", revalidateOnFocus);
    };
  }, []);

  if (session.status === "authenticated" && canAccessWorkspace(session.role, requiredRole)) {
    return children;
  }

  const isLoading = session.status === "loading";
  const isUnauthenticated = session.status === "unauthenticated";
  const isForbidden = session.status === "forbidden" || session.status === "authenticated";
  const heading = isLoading
    ? "Verifying your session"
    : isUnauthenticated
      ? "Sign in required"
      : isForbidden
        ? "Access not permitted"
        : "Workspace unavailable";
  const message = isLoading
    ? "We are checking your account before opening this workspace."
    : isUnauthenticated
      ? "No active session was found. Sign in with an account assigned to this workspace, then return here."
      : isForbidden
        ? session.status === "authenticated"
          ? ui("This page requires the {0} role. Your current role is {1}.", ui(requiredRole), ui(session.role))
          : "Your account is not allowed to access this workspace."
        : "We could not verify your account right now. Check your connection and try again.";
  const Icon = isLoading ? LoaderCircle : isForbidden ? ShieldAlert : LockKeyhole;

  return (
    <div className="cm-studio-bg min-h-screen px-4 py-8 text-[#17212c] sm:grid sm:place-items-center sm:px-6">
      <main aria-busy={isLoading} className="mx-auto w-full max-w-xl">
        <a aria-label={ui("CareerMatch AI home")} className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:text-[#007c5a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007c5a]" href="/">
          <ArrowLeft aria-hidden="true" size={16} />
          <BrandLogo compact />
        </a>
        <Card className="text-center" padding="lg" role={isLoading ? "status" : "alert"}>
          <span className={`mx-auto grid size-14 place-items-center rounded-2xl border shadow-sm ${isForbidden ? "border-rose-200 bg-rose-50 text-rose-700" : "border-[#cde5da] bg-gradient-to-br from-[#eef9f3] to-[#d5eee1] text-[#007c5a]"}`}>
            <Icon aria-hidden="true" className={isLoading ? "animate-spin" : ""} size={24} />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight sm:text-2xl">{ui(heading)}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5c6672]">{ui(message)}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!isLoading && !isForbidden ? (
              <Button icon={<RefreshCw aria-hidden="true" size={16} />} onClick={() => { setSession({ status: "loading" }); setAttempt((current) => current + 1); }}>
                {ui("Try again")}
              </Button>
            ) : null}
            {!isLoading ? (
              <a className="action-link" href="/">
                {ui("Return to home")}
              </a>
            ) : null}
            {isUnauthenticated ? (
              <a className="cm-btn-primary inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007c5a]" href={`/sign-in?workspace=${requiredRole}`}>
                {ui("Sign in")}
              </a>
            ) : null}
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">{ui("Workspace access is checked in the browser for navigation. Backend APIs must enforce permissions for protected data and actions.")}</p>
        </Card>
      </main>
    </div>
  );
}

export { RoleProtectedLayout };
