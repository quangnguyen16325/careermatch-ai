
/* =========================================================
   STUDENT AUTH SERVICE
   Registration and login for Student workspace.
========================================================= */

import {
  login,
  register,
  resendVerification,
  logout,
  mapAuthApiError,
  AuthApiError,
} from "../../auth/authApi";

import type {
  LoginRequest,
  LoginResponse,
} from "../../auth/authTypes";

import {
  establishWorkspaceSession,
  clearWorkspaceSession,
  getWorkspaceAccess,
} from "../../auth/workspaceSession";

/* =========================================================
   TYPES
========================================================= */

export type StudentRegistrationResult = { verificationRequested: boolean };

export type StudentRegisterRequest = {
  fullName: string;
  email: string;
  password: string;
};

export type StudentLoginRequest = {
  email: string;
  password: string;
};

export class StudentAuthError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    code: string,
    status = 400,
    retryAfterSeconds?: number,
  ) {
    super(message);

    this.name = "StudentAuthError";
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/* =========================================================
   ERROR MAPPING
========================================================= */

function convertAuthError(
  error: unknown,
): StudentAuthError {
  if (error instanceof StudentAuthError) {
    return error;
  }

  if (error instanceof AuthApiError) {
    const mapped = mapAuthApiError(error);

    return new StudentAuthError(
      mapped.message,
      error.code,
      error.status,
      mapped.retryAfterSeconds,
    );
  }

  return new StudentAuthError(
    "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.",
    "UNKNOWN",
    0,
  );
}

/* =========================================================
   REGISTER STUDENT
========================================================= */

/**
 * Register Student account.
 *
 * POST /api/v1/auth/register
 *
 * Request:
 * {
 *   fullName: string,
 *   email: string,
 *   password: string,
 *   role: "STUDENT"
 * }
 *
 * A new account must verify its email before login.
 */
export async function registerStudent(
  input: StudentRegisterRequest,
): Promise<StudentRegistrationResult> {
  try {
    await register({
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      role: "STUDENT",
    });
    // Registration creates the pending account; email delivery is a separate API.
    // Do not report account creation as failed if this second request fails.
    try {
      await resendVerification({ email: input.email.trim().toLowerCase() });
      return { verificationRequested: true };
    } catch {
      return { verificationRequested: false };
    }
  } catch (error) {
    throw convertAuthError(error);
  }
}

/* =========================================================
   LOGIN STUDENT
========================================================= */

/**
 * Login Student account.
 *
 * POST /api/v1/auth/login
 *
 * Only STUDENT accounts with ACTIVE status
 * are allowed to access Student workspace.
 */
export async function loginStudent(
  input: StudentLoginRequest,
): Promise<LoginResponse> {
  try {
    const request: LoginRequest = {
      email: input.email.trim().toLowerCase(),
      password: input.password,
    };

    const result = await login(request);

    /* -----------------------------------------------
       1. Check account role
    ------------------------------------------------ */

    if (result.user.role !== "STUDENT") {
      clearWorkspaceSession();

      // Remove the refresh cookie if another role
      // successfully authenticated through this page.
      try {
        await logout();
      } catch {
        // Access remains denied.
      }

      throw new StudentAuthError(
        "Tài khoản này không thuộc vai trò Sinh viên.",
        "FORBIDDEN",
        403,
      );
    }

    /* -----------------------------------------------
       2. Check account status
    ------------------------------------------------ */

    if (result.user.status !== "ACTIVE") {
      clearWorkspaceSession();

      if (
        result.user.status === "PENDING_VERIFICATION"
      ) {
        throw new StudentAuthError(
          "Email chưa được xác minh. Vui lòng kiểm tra hộp thư.",
          "EMAIL_NOT_VERIFIED",
          403,
        );
      }

      throw new StudentAuthError(
        "Tài khoản hiện không hoạt động. Vui lòng liên hệ hỗ trợ.",
        "ACCOUNT_SUSPENDED",
        403,
      );
    }

    /* -----------------------------------------------
       3. Establish shared session
    ------------------------------------------------ */

    establishWorkspaceSession(
      result.accessToken,
      result.expiresIn,
      result.user.role,
    );

    /* -----------------------------------------------
       4. Verify session using /auth/me
    ------------------------------------------------ */

    const session = await getWorkspaceAccess();

    if (session.status !== "authenticated") {
      clearWorkspaceSession();

      throw new StudentAuthError(
        "Không thể xác minh phiên đăng nhập. Vui lòng thử lại.",
        "SESSION_UNAVAILABLE",
        503,
      );
    }

    /* -----------------------------------------------
       5. Check authenticated role
    ------------------------------------------------ */

    if (session.role !== "STUDENT") {
      clearWorkspaceSession();

      throw new StudentAuthError(
        "Bạn không có quyền truy cập Student Workspace.",
        "FORBIDDEN",
        403,
      );
    }

    return result;
  } catch (error) {
    throw convertAuthError(error);
  }
}

/* =========================================================
   LOGOUT STUDENT
========================================================= */

/**
 * Logout Student and clear the shared session.
 */
export async function logoutStudent(): Promise<void> {
  try {
    await logout();
  } finally {
    clearWorkspaceSession();
  }
}
