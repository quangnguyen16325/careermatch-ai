
/* =========================================================
   WORKSPACE SESSION
   Shared authentication session for Student, Employer, Admin.
========================================================= */

export type WorkspaceSessionResult =
  | {
      status: "authenticated";
      role: string;
    }
  | {
      status: "unauthenticated";
    }
  | {
      status: "forbidden";
    }
  | {
      status: "unavailable";
    };

export type WorkspaceAccessResult =
  | {
      status: "authenticated";
      role: string;
      accessToken: string;
    }
  | Exclude<
      WorkspaceSessionResult,
      { status: "authenticated" }
    >;

export type WorkspaceAccessTokenResult =
  | {
      status: "authenticated";
      accessToken: string;
    }
  | {
      status: "unauthenticated";
    }
  | {
      status: "unavailable";
    };

type JsonObject = Record<string, unknown>;

type CachedAccessToken = {
  accessToken: string;
  validUntil: number;
};

const apiBaseUrl = (
  import.meta.env.VITE_API_URL || "/api/v1"
).replace(/\/+$/, "");

const WORKSPACE_HINT_KEY = "cm_workspace_hint";

export type WorkspaceHintRole = "STUDENT" | "EMPLOYER" | "ADMIN";

function isWorkspaceHintRole(value: unknown): value is WorkspaceHintRole {
  return value === "STUDENT" || value === "EMPLOYER" || value === "ADMIN";
}

/**
 * Non-secret UI hint used only by public pages (like /) to decide whether
 * to verify an existing cookie-backed session without triggering extra API
 * requests for anonymous visitors. Never stores tokens or credentials.
 */
export function getStoredWorkspaceHint(): WorkspaceHintRole | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(WORKSPACE_HINT_KEY);
    return isWorkspaceHintRole(raw) ? raw : null;
  } catch {
    return null;
  }
}

function setStoredWorkspaceHint(role: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (isWorkspaceHintRole(role)) {
      window.localStorage.setItem(WORKSPACE_HINT_KEY, role);
    }
  } catch {
    // Ignore storage errors (private mode / disabled storage).
  }
}

function clearStoredWorkspaceHint(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(WORKSPACE_HINT_KEY);
  } catch {
    // Ignore storage errors.
  }
}

/* =========================================================
   SESSION STATE
========================================================= */

let cachedToken: CachedAccessToken | null = null;

let pendingSession:
  | Promise<WorkspaceAccessResult>
  | null = null;

let sessionGeneration = 0;

/* =========================================================
   HELPERS
========================================================= */

function isJsonObject(
  value: unknown,
): value is JsonObject {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

async function readJson(
  response: Response,
): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/* =========================================================
   CLEAR SESSION
========================================================= */

/**
 * Clear the in-memory access token and invalidate
 * pending session requests.
 */
export function clearWorkspaceSession(): void {
  sessionGeneration += 1;
  cachedToken = null;
  pendingSession = null;
  clearStoredWorkspaceHint();
}

/* =========================================================
   ESTABLISH SESSION
========================================================= */

/**
 * Establish a workspace session after successful login.
 *
 * Access token:
 * - Stored in memory only.
 * - Never stored in localStorage or sessionStorage.
 *
 * Refresh token:
 * - Managed by the backend.
 * - Stored in an HttpOnly cookie.
 */
export function establishWorkspaceSession(
  accessToken: string,
  expiresIn: number,
  role?: string,
): void {
  if (
    typeof accessToken !== "string" ||
    !accessToken.trim() ||
    !Number.isFinite(expiresIn) ||
    expiresIn <= 0
  ) {
    throw new Error(
      "Invalid workspace session credentials.",
    );
  }

  sessionGeneration += 1;
  pendingSession = null;

  cachedToken = {
    accessToken,
    validUntil:
      Date.now() +
      Math.max(expiresIn - 30, 1) * 1000,
  };
  if (role) {
    setStoredWorkspaceHint(role);
  }
}

/* =========================================================
   RESOLVE WORKSPACE ACCESS
========================================================= */

async function resolveWorkspaceAccess(
  forceRefresh = false,
): Promise<WorkspaceAccessResult> {
  const generation = sessionGeneration;

  try {
    const cachedAccessToken =
      !forceRefresh &&
      cachedToken &&
      cachedToken.validUntil > Date.now()
        ? cachedToken.accessToken
        : null;

    let accessToken = cachedAccessToken;

    /* -----------------------------------------------
       1. Refresh access token if necessary
    ------------------------------------------------ */

    if (!accessToken) {
      const refreshResponse = await fetch(
        `${apiBaseUrl}/auth/refresh`,
        {
          method: "POST",
          credentials: "include",
          cache: "no-store",
        },
      );

      if (generation !== sessionGeneration) {
        return {
          status: "unauthenticated",
        };
      }

      if (refreshResponse.status === 401) {
        clearWorkspaceSession();

        return {
          status: "unauthenticated",
        };
      }

      if (!refreshResponse.ok) {
        return {
          status: "unavailable",
        };
      }

      const payload = await readJson(refreshResponse);

      if (generation !== sessionGeneration) {
        return {
          status: "unauthenticated",
        };
      }

      if (
        !isJsonObject(payload) ||
        typeof payload.accessToken !== "string" ||
        payload.tokenType !== "Bearer"
      ) {
        return {
          status: "unavailable",
        };
      }

      accessToken = payload.accessToken;

      if (
        typeof payload.expiresIn === "number" &&
        payload.expiresIn > 0
      ) {
        cachedToken = {
          accessToken,
          validUntil:
            Date.now() +
            Math.max(payload.expiresIn - 30, 1) *
              1000,
        };
      }
    }

    /* -----------------------------------------------
       2. Verify authenticated user
    ------------------------------------------------ */

    const userResponse = await fetch(
      `${apiBaseUrl}/auth/me`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    if (generation !== sessionGeneration) {
      return {
        status: "unauthenticated",
      };
    }

    if (userResponse.status === 401) {
      if (cachedAccessToken) {
        if (
          cachedToken?.accessToken === cachedAccessToken
        ) {
          cachedToken = null;
        }

        return resolveWorkspaceAccess(true);
      }

      clearWorkspaceSession();

      return {
        status: "unauthenticated",
      };
    }

    if (userResponse.status === 403) {
      clearWorkspaceSession();

      return {
        status: "forbidden",
      };
    }

    if (!userResponse.ok) {
      return {
        status: "unavailable",
      };
    }

    const userPayload = await readJson(userResponse);

    if (generation !== sessionGeneration) {
      return {
        status: "unauthenticated",
      };
    }

    if (
      !isJsonObject(userPayload) ||
      typeof userPayload.role !== "string" ||
      !userPayload.role.trim()
    ) {
      return {
        status: "unavailable",
      };
    }

    setStoredWorkspaceHint(userPayload.role);

    return {
      status: "authenticated",
      role: userPayload.role,
      accessToken,
    };
  } catch {
    if (generation !== sessionGeneration) {
      return {
        status: "unauthenticated",
      };
    }

    return {
      status: "unavailable",
    };
  }
}

/* =========================================================
   SHARED SESSION REQUEST
========================================================= */

/**
 * Reuse one in-flight refresh/session request.
 *
 * This is important because refresh tokens rotate.
 * Multiple simultaneous refresh requests can invalidate
 * one another.
 */
function getWorkspaceAccess(): Promise<WorkspaceAccessResult> {
  if (pendingSession) {
    return pendingSession;
  }

  const request = resolveWorkspaceAccess();

  pendingSession = request;

  void request.then(() => {
    if (pendingSession === request) {
      pendingSession = null;
    }
  });

  return request;
}

/* =========================================================
   PUBLIC SESSION METHODS
========================================================= */

/**
 * Get the current authenticated user role.
 */
export async function resolveWorkspaceSession():
Promise<WorkspaceSessionResult> {
  const result = await getWorkspaceAccess();

  if (result.status !== "authenticated") {
    return result;
  }

  return {
    status: "authenticated",
    role: result.role,
  };
}

export async function getWorkspaceSession():
Promise<WorkspaceSessionResult> {
  return resolveWorkspaceSession();
}

/**
 * Get access token and authenticated role.
 */
export async function resolveWorkspaceAccessToken():
Promise<WorkspaceAccessTokenResult> {
  const result = await getWorkspaceAccess();

  if (result.status === "authenticated") {
    return {
      status: "authenticated",
      accessToken: result.accessToken,
    };
  }

  if (result.status === "unauthenticated") {
    return {
      status: "unauthenticated",
    };
  }

  return {
    status: "unavailable",
  };
}

/* =========================================================
   SESSION ERROR
========================================================= */

export class WorkspaceSessionError extends Error {
  readonly status: number | null;

  constructor(status: number | null) {
    super(
      status === 401
        ? "Sign in to continue."
        : "Your session could not be verified. Try again.",
    );

    this.name = "WorkspaceSessionError";
    this.status = status;
  }
}

/* =========================================================
   ACCESS TOKEN
========================================================= */

export async function getWorkspaceAccessToken():
Promise<string> {
  const result = await resolveWorkspaceAccessToken();

  if (result.status !== "authenticated") {
    const expired =
      result.status === "unauthenticated";

    if (
      expired &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent("workspace:session-expired"),
      );
    }

    throw new WorkspaceSessionError(
      expired ? 401 : null,
    );
  }

  return result.accessToken;
}

export const refreshWorkspaceAccessToken =
  getWorkspaceAccessToken;

/* =========================================================
   EXPORTS
========================================================= */

export {
  getWorkspaceAccess,
};
