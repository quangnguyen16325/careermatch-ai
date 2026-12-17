import {
  AuthValidationError,
  assertValidAuthInput,
  normalizeEmail,
  validateAccountTokenRequest,
  validateLoginRequest,
  validateRecoveryEmailRequest,
  validateResetPasswordRequest,
} from "./authValidation";
import type {
  AccountTokenRequest,
  AuthApiErrorCode,
  AuthErrorMessage,
  LoginRequest,
  LoginResponse,
  RecoveryAcknowledgement,
  RecoveryEmailRequest,
  ResetPasswordRequest,
} from "./authTypes";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api/v1").replace(
  /\/+$/,
  "",
);
type Fetcher = typeof fetch;
export class AuthApiError extends Error {
  readonly status: number;
  readonly code: AuthApiErrorCode;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: AuthApiErrorCode,
    retryAfterSeconds?: number,
  ) {
    super(
      status === 0
        ? "The authentication service could not be reached."
        : "The authentication request failed.",
    );
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLoginResponse(value: unknown): value is LoginResponse {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  const user = value.user;
  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    typeof user.role === "string" &&
    typeof user.status === "string" &&
    (typeof user.emailVerified === "string" || user.emailVerified === null) &&
    typeof value.accessToken === "string" &&
    value.tokenType === "Bearer" &&
    typeof value.expiresIn === "number"
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function parseRetryAfter(response: Response): number | undefined {
  const value = response.headers.get("Retry-After");
  if (!value || !/^\d+$/.test(value)) return undefined;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}

function errorCode(payload: unknown, status: number): AuthApiErrorCode {
  if (!isRecord(payload) || typeof payload.code !== "string") {
    if (status === 400) return "VALIDATION_ERROR";
    if (status === 401) return "AUTHENTICATION_REQUIRED";
    if (status === 403) return "FORBIDDEN";
    if (status === 429) return "RATE_LIMITED";
    if (status >= 500) return "INTERNAL_ERROR";
    return "UNKNOWN";
  }
  const knownCodes: AuthApiErrorCode[] = [
    "EMAIL_ALREADY_EXISTS",
    "ACCOUNT_SUSPENDED",
    "EMAIL_NOT_VERIFIED",
    "FORBIDDEN",
    "INTERNAL_ERROR",
    "INVALID_CREDENTIALS",
    "INVALID_REFRESH_TOKEN",
    "INVALID_RESET_TOKEN",
    "INVALID_VERIFICATION_TOKEN",
    "RATE_LIMITED",
    "VALIDATION_ERROR",
    "AUTHENTICATION_REQUIRED",
  ];
  return knownCodes.includes(payload.code as AuthApiErrorCode)
    ? (payload.code as AuthApiErrorCode)
    : "UNKNOWN";
}

export function mapAuthApiError(error: unknown): AuthErrorMessage {
  if (error instanceof AuthValidationError) {
    return { message: "Vui lòng kiểm tra lại thông tin đã nhập." };
  }
  if (!(error instanceof AuthApiError)) {
    return { message: "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại." };
  }

  const messages: Record<AuthApiErrorCode, string> = {
    EMAIL_ALREADY_EXISTS:
      "An account already uses this email. Sign in or recover your password.",
    ACCOUNT_SUSPENDED:
      "Tài khoản đã bị tạm ngưng. Vui lòng liên hệ bộ phận hỗ trợ.",
    EMAIL_NOT_VERIFIED:
      "Email chưa được xác minh. Hãy kiểm tra hộp thư hoặc yêu cầu gửi lại email xác minh.",
    FORBIDDEN: "Yêu cầu không được phép thực hiện.",
    INTERNAL_ERROR: "Dịch vụ đang gặp sự cố. Vui lòng thử lại sau.",
    INVALID_CREDENTIALS: "Email hoặc mật khẩu không chính xác.",
    INVALID_REFRESH_TOKEN:
      "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    INVALID_RESET_TOKEN:
      "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
    INVALID_VERIFICATION_TOKEN:
      "Liên kết xác minh email không hợp lệ hoặc đã hết hạn.",
    RATE_LIMITED: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng đợi rồi thử lại.",
    VALIDATION_ERROR: "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.",
    AUTHENTICATION_REQUIRED:
      "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
    UNKNOWN: "Không thể hoàn tất yêu cầu. Vui lòng thử lại sau.",
  };
  const message =
    error.status === 0
      ? "Không thể kết nối dịch vụ. Hãy kiểm tra kết nối rồi thử lại."
      : error.status >= 500
        ? "Dịch vụ đang gặp sự cố. Vui lòng thử lại sau."
        : messages[error.code];

  return {
    message,
    ...(error.retryAfterSeconds === undefined
      ? {}
      : { retryAfterSeconds: error.retryAfterSeconds }),
  };
}

async function request(
  path: string,
  init: RequestInit,
  fetcher: Fetcher,
): Promise<Response> {
  try {
    const response = await fetcher(`${apiBaseUrl}${path}`, {
      cache: "no-store",
      ...init,
    });
    if (!response.ok) {
      const payload = await readJson(response);
      throw new AuthApiError(
        response.status,
        errorCode(payload, response.status),
        parseRetryAfter(response),
      );
    }
    return response;
  } catch (error) {
    if (error instanceof AuthApiError) throw error;
    throw new AuthApiError(0, "UNKNOWN");
  }
}

async function postJson<T>(
  path: string,
  body: unknown,
  fetcher: Fetcher,
): Promise<T> {
  const response = await request(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    fetcher,
  );
  return (await readJson(response)) as T;
}

function jsonHeaders() {
  return { "Content-Type": "application/json" };
}

export async function login(
  input: LoginRequest,
  fetcher: Fetcher = fetch,
): Promise<LoginResponse> {
  assertValidAuthInput(validateLoginRequest(input));
  const response = await request(
    "/auth/login",
    {
      method: "POST",
      credentials: "include",
      headers: jsonHeaders(),
      body: JSON.stringify({
        email: normalizeEmail(input.email),
        password: input.password,
      }),
    },
    fetcher,
  );
  const payload: unknown = await readJson(response);
  if (!isLoginResponse(payload)) {
    throw new AuthApiError(response.status, "UNKNOWN");
  }
  return payload;
}

export async function logout(fetcher: Fetcher = fetch): Promise<void> {
  await request(
    "/auth/logout",
    { method: "POST", credentials: "include", keepalive: true },
    fetcher,
  );
}

async function sendRecoveryEmail(
  path: string,
  input: RecoveryEmailRequest,
  fetcher: Fetcher,
): Promise<RecoveryAcknowledgement> {
  assertValidAuthInput(validateRecoveryEmailRequest(input));
  return postJson(path, { email: normalizeEmail(input.email) }, fetcher);
}

export function resendVerification(
  input: RecoveryEmailRequest,
  fetcher: Fetcher = fetch,
) {
  return sendRecoveryEmail("/auth/resend-verification", input, fetcher);
}

export function forgotPassword(
  input: RecoveryEmailRequest,
  fetcher: Fetcher = fetch,
) {
  return sendRecoveryEmail("/auth/forgot-password", input, fetcher);
}

export async function verifyEmail(
  input: AccountTokenRequest,
  fetcher: Fetcher = fetch,
): Promise<void> {
  assertValidAuthInput(validateAccountTokenRequest(input));
  await request(
    "/auth/verify-email",
    {
      method: "POST",
      headers: jsonHeaders(),
      body: JSON.stringify(input),
    },
    fetcher,
  );
}

export async function resetPassword(
  input: ResetPasswordRequest,
  fetcher: Fetcher = fetch,
): Promise<void> {
  assertValidAuthInput(validateResetPasswordRequest(input));
  await request(
    "/auth/reset-password",
    {
      method: "POST",
      headers: jsonHeaders(),
      body: JSON.stringify(input),
    },
    fetcher,
  );
}

export { apiBaseUrl };

export type RegisterRequest = {
  fullName: string;
  email: string;
  password: string;
  role: "STUDENT" | "EMPLOYER";
};
export async function register(
  input: RegisterRequest,
  fetcher: Fetcher = fetch,
): Promise<void> {
  assertValidAuthInput(validateLoginRequest(input));
  if (
    !input.fullName.trim() ||
    input.fullName.trim().length > 120 ||
    !["STUDENT", "EMPLOYER"].includes(input.role)
  ) {
    throw new AuthApiError(400, "VALIDATION_ERROR");
  }
  await postJson(
    "/auth/register",
    {
      ...input,
      fullName: input.fullName.trim(),
      email: normalizeEmail(input.email),
    },
    fetcher,
  );
}
