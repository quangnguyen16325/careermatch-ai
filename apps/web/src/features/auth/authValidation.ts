import type {
  AccountTokenRequest,
  LoginRequest,
  RecoveryEmailRequest,
  ResetPasswordRequest,
} from "./authTypes";

export type AuthValidationField = "email" | "password" | "token";
export type AuthValidationErrors = Partial<Record<AuthValidationField, string>>;

export class AuthValidationError extends Error {
  readonly fields: AuthValidationErrors;

  constructor(fields: AuthValidationErrors) {
    super("Please check the authentication form.");
    this.name = "AuthValidationError";
    this.fields = fields;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return "Vui lòng nhập email.";
  if (normalized.length > 254) return "Email không được dài quá 254 ký tự.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return "Vui lòng nhập email đúng định dạng.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 12 || password.length > 128) {
    return "Mật khẩu phải có từ 12 đến 128 ký tự.";
  }
  return null;
}

export function validateAccountToken(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return "Liên kết không hợp lệ hoặc đã hết hạn.";
  }
  return null;
}

export function validateLoginRequest(
  input: LoginRequest,
): AuthValidationErrors {
  const errors: AuthValidationErrors = {};
  const emailError = validateEmail(input.email);
  const passwordError = validatePassword(input.password);
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateRecoveryEmailRequest(
  input: RecoveryEmailRequest,
): AuthValidationErrors {
  const error = validateEmail(input.email);
  return error ? { email: error } : {};
}

export function validateAccountTokenRequest(
  input: AccountTokenRequest,
): AuthValidationErrors {
  const error = validateAccountToken(input.token);
  return error ? { token: error } : {};
}

export function validateResetPasswordRequest(
  input: ResetPasswordRequest,
): AuthValidationErrors {
  const errors = validateAccountTokenRequest(input);
  const passwordError = validatePassword(input.newPassword);
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function assertValidAuthInput(errors: AuthValidationErrors): void {
  if (Object.keys(errors).length > 0) throw new AuthValidationError(errors);
}
