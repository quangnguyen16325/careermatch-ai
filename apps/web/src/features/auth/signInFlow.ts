import { clearWorkspaceSession, getWorkspaceSession } from "./workspaceSession";
import { login } from "./authApi";
import type { LoginRequest } from "./authTypes";

export type SignInWorkspace = "STUDENT" | "EMPLOYER" | "ADMIN";
export type SignInResult =
  | { status: "ready"; destination: string }
  | { status: "forbidden" }
  | { status: "unauthenticated" }
  | { status: "unavailable" };

type SignInDependencies = {
  authenticate: (input: LoginRequest) => Promise<unknown>;
  clearSession: () => void;
  readSession: () => Promise<
    | { status: "authenticated"; role: string }
    | { status: "unauthenticated" | "forbidden" | "unavailable" }
  >;
};

const defaultDependencies: SignInDependencies = {
  authenticate: login,
  clearSession: clearWorkspaceSession,
  readSession: getWorkspaceSession,
};

export function requestedSignInWorkspace(
  search: string,
): SignInWorkspace | null {
  const requested = new URLSearchParams(search).get("workspace")?.toUpperCase();
  return requested === "STUDENT" ||
    requested === "EMPLOYER" ||
    requested === "ADMIN"
    ? requested
    : null;
}

export async function completeSignIn(
  input: LoginRequest,
  requestedWorkspace: SignInWorkspace | null,
  dependencies: SignInDependencies = defaultDependencies,
): Promise<SignInResult> {
  await dependencies.authenticate(input);
  // The HttpOnly refresh cookie is the session source. Re-read the current
  // backend role instead of trusting a client-provided role or stale cache.
  dependencies.clearSession();
  const session = await dependencies.readSession();
  if (session.status !== "authenticated") return { status: session.status };

  const role = session.role.toUpperCase();
  if (role !== "STUDENT" && role !== "EMPLOYER" && role !== "ADMIN")
    return { status: "forbidden" };
  if (requestedWorkspace && requestedWorkspace !== role) {
    return { status: "forbidden" };
  }
  return {
    status: "ready",
    destination:
      role === "ADMIN"
        ? "/admin.html"
        : role === "STUDENT"
          ? "/student.html"
          : "/employer.html",
  };
}
