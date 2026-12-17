import { apiClient } from "./apiClient";

export interface AuthUser {
  id: string;
  email: string;
  role: "STUDENT" | "EMPLOYER" | "ADMIN";
  status: string;
  fullName?: string;
}

export interface MobileLoginResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
  tokenType: string;
  expiresIn: number;
}

export async function mobileLogin(email: string, password: string): Promise<AuthUser> {
  const response = await apiClient.post<MobileLoginResponse>(
    "/auth/mobile/login",
    { email, password },
    { auth: false },
  );
  await apiClient.setTokens(response.accessToken, response.refreshToken);
  return response.user;
}

export async function registerStudent(payload: {
  fullName: string;
  email: string;
  password: string;
}) {
  return apiClient.post<{ message?: string }>(
    "/auth/register",
    { ...payload, role: "STUDENT" },
    { auth: false },
  );
}

export async function forgotPassword(email: string) {
  return apiClient.post<{ message: string }>(
    "/auth/forgot-password",
    { email },
    { auth: false },
  );
}

export async function resendVerification(email: string) {
  return apiClient.post<{ message: string }>(
    "/auth/resend-verification",
    { email },
    { auth: false },
  );
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  return apiClient.get<AuthUser>("/auth/me");
}

export async function mobileLogout(): Promise<void> {
  const refreshToken = apiClient.getRefreshToken();
  try {
    await apiClient.post(
      "/auth/mobile/logout",
      refreshToken ? { refreshToken } : {},
      { auth: false },
    );
  } finally {
    await apiClient.clearTokens();
  }
}
