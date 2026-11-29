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
  let timeout: ReturnType<typeof setTimeout>;
  const deadline = new Promise<boolean>((resolve) => {
    timeout = setTimeout(() => resolve(false), 4000);
  });
  // Keep revocation running if the UI deadline expires.
  const serverResult = requestLogout()
    .then(() => true)
    .catch(() => false);
  const request = Promise.race([serverResult, deadline]).finally(() => {
      clearTimeout(timeout);
      clearSession();
      logoutRequest = null;
    });
  logoutRequest = request;
  return request;
}
