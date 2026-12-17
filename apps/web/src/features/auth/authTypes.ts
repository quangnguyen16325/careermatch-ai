export type AuthAccountRole = "ADMIN" | "EMPLOYER" | "STUDENT" | (string & {});

export type AuthAccountStatus =
  "ACTIVE" | "PENDING_VERIFICATION" | "SUSPENDED" | (string & {});

export type AuthUser = {
  id: string;
  email: string;
  role: AuthAccountRole;
  status: AuthAccountStatus;
  emailVerified: string | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  user: AuthUser;
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
};

export type RecoveryEmailRequest = { email: string };
export type AccountTokenRequest = { token: string };
export type ResetPasswordRequest = AccountTokenRequest & {
  newPassword: string;
};

export type RecoveryAcknowledgement = { message: string };

export type AuthApiErrorCode =
  | "EMAIL_ALREADY_EXISTS"
  | "ACCOUNT_SUSPENDED"
  | "EMAIL_NOT_VERIFIED"
  | "FORBIDDEN"
  | "INTERNAL_ERROR"
  | "INVALID_CREDENTIALS"
  | "INVALID_REFRESH_TOKEN"
  | "INVALID_RESET_TOKEN"
  | "INVALID_VERIFICATION_TOKEN"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_REQUIRED"
  | "UNKNOWN";

export type AuthErrorMessage = {
  message: string;
  retryAfterSeconds?: number;
};
