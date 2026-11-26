import { logout } from "./authApi";
import { clearWorkspaceSession } from "./workspaceSession";

let logoutRequest: Promise<boolean> | null = null;

export function isSigningOut(): boolean {
  return logoutRequest !== null;
}

/** Revoke the cookie-backed session and always discard the in-memory bearer. */
export function endWorkspaceSession(
  requestLogout: () => Promise<void> = logout,
  clearSession: () => void = clearWorkspaceSession,
): Promise<boolean> {
  if (logoutRequest) return logoutRequest;

  clearSession();
  const request = requestLogout()
    .then(() => true)
    .catch(() => false)
    .finally(() => {
      clearSession();
      logoutRequest = null;
    });
  logoutRequest = request;
  return request;
}
