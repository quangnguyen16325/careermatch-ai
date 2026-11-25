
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
   1. TYPES
========================================================= */

export type StudentRegisterRequest = {
  fullName: string;
  email: string;
  password: string;
  role: "STUDENT";
};

export type StudentLoginRequest = LoginRequest;

export type StudentRegistrationResult = {
  verificationRequested: boolean;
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

    Object.setPrototypeOf(
      this,
      StudentAuthError.prototype,
    );
  }
}

/* =========================================================
   2. ERROR MAPPING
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

  if (error instanceof Error) {
    return new StudentAuthError(
      error.message,
      "UNKNOWN",
      0,
    );
  }

  return new StudentAuthError(
    "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.",
    "UNKNOWN",
    0,
  );
}

/* =========================================================
   3. REGISTER STUDENT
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
 * After registration, request a verification email.
 *
 * If the verification email request fails, the account
 * remains created and the UI can offer resend verification.
 */
export async function registerStudent(
  input: StudentRegisterRequest,
): Promise<StudentRegistrationResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  try {
    await register({
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      password: input.password,
      role: "STUDENT",
    });
  } catch (error) {
    throw convertAuthError(error);
  }

  try {
    await resendVerification({
      email: normalizedEmail,
    });

    return {
      verificationRequested: true,
    };
  } catch {
    /*
     * Account creation already succeeded.
     * Do not report registration failure here.
     *
     * The user can request another verification email
     * through the resend-verification page.
     */
    return {
      verificationRequested: false,
    };
  }
}

/* =========================================================
   4. LOGIN STUDENT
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

      /*
       * The login endpoint may already have created
       * an authentication cookie for another role.
       * Attempt to invalidate it before rejecting access.
       */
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
   5. LOGOUT STUDENT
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
