
import {
  useId,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

import type {
  LoginRequest,
  LoginResponse,
} from "../../../auth/authTypes";

/* =========================================================
   1. TYPES
========================================================= */

export type StudentLoginPayload = LoginRequest;

export type StudentLoginUser = LoginResponse["user"];

export type StudentLoginResult = LoginResponse;

export interface StudentLoginPageProps {
  onLogin: (
    payload: StudentLoginPayload,
  ) => Promise<StudentLoginResult>;

  onNavigateToRegister?: () => void;
  onNavigateToForgotPassword?: () => void;
  onNavigateToHome?: () => void;
  onLoginSuccess?: (result: StudentLoginResult) => void;
}

type LoginErrors = {
  email?: string;
  password?: string;
};

type LoginFeedback = {
  code?: string;
  message: string;
  type: "error" | "warning";
};

/* =========================================================
   2. DESIGN TOKENS
========================================================= */

const COLORS = {
  navy: "#153B65",
  navyDark: "#102D4C",
  blue: "#2563EB",
  blueLight: "#EFF6FF",
  green: "#16804A",
  red: "#DC2626",
  redLight: "#FEF2F2",
  border: "#DCE4EF",
  text: "#172B4D",
  muted: "#64748B",
  white: "#FFFFFF",
  background: "#F8FAFC",
};

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "grid",
    gridTemplateColumns: "minmax(0, 0.95fr) minmax(0, 1.05fr)",
    fontFamily:
      'Roboto, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    color: COLORS.text,
    background: COLORS.white,
  },

  brandPanel: {
    padding: "64px 8%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    color: COLORS.white,
    background:
      "linear-gradient(145deg, #102D4C 0%, #153B65 55%, #2563EB 120%)",
  },

  logo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    fontSize: 22,
    fontWeight: 800,
  },

  logoIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    display: "grid",
    placeItems: "center",
    background: COLORS.white,
    color: COLORS.blue,
    fontSize: 22,
  },

  brandContent: {
    maxWidth: 540,
    margin: "auto",
  },

  eyebrow: {
    fontSize: 12,
    color: "#BFDBFE",
    letterSpacing: 2,
    fontWeight: 700,
  },

  brandTitle: {
    fontSize: "clamp(34px, 4vw, 48px)",
    fontWeight: 800,
    lineHeight: 1.17,
    letterSpacing: "-1.5px",
    margin: "26px 0 20px",
  },

  brandDescription: {
    fontSize: 15,
    lineHeight: 1.8,
    color: "#D8E7FA",
  },

  statisticList: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: 14,
    marginTop: 45,
  },

  statistic: {
    padding: 18,
    borderRadius: 12,
    background: "rgba(255,255,255,.10)",
    border: "1px solid rgba(255,255,255,.13)",
  },

  statisticValue: {
    fontSize: 22,
    fontWeight: 800,
    marginBottom: 5,
  },

  statisticLabel: {
    color: "#D8E7FA",
    fontSize: 12,
  },

  footer: {
    fontSize: 12,
    color: "#B8CDE5",
  },

  formPanel: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "48px 8%",
  },

  formContainer: {
    width: "100%",
    maxWidth: 450,
  },

  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 60,
  },

  formTitle: {
    fontSize: 34,
    fontWeight: 800,
    letterSpacing: "-1.1px",
    color: COLORS.navyDark,
    margin: "0 0 10px",
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 1.7,
    color: COLORS.muted,
    marginBottom: 35,
  },

  field: {
    marginBottom: 22,
  },

  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 9,
  },

  input: {
    width: "100%",
    height: 50,
    boxSizing: "border-box",
    border: `1px solid ${COLORS.border}`,
    borderRadius: 9,
    background: COLORS.white,
    color: COLORS.text,
    padding: "0 15px",
    outline: "none",
    fontSize: 14,
    transition: "border-color .2s, box-shadow .2s",
  },

  inputError: {
    borderColor: COLORS.red,
    background: "#FFFAFA",
  },

  passwordWrapper: {
    position: "relative",
  },

  passwordInput: {
    paddingRight: 76,
  },

  passwordToggle: {
    position: "absolute",
    right: 13,
    top: "50%",
    transform: "translateY(-50%)",
    border: 0,
    background: "transparent",
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },

  errorText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 7,
    lineHeight: 1.5,
  },

  helperText: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 7,
  },

  optionsRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    margin: "3px 0 25px",
    gap: 10,
  },

  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: COLORS.muted,
    fontSize: 12,
  },

  link: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: 700,
    textDecoration: "none",
    cursor: "pointer",
  },

  primaryButton: {
    width: "100%",
    height: 51,
    border: 0,
    borderRadius: 9,
    background: COLORS.blue,
    color: COLORS.white,
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    transition: "background .2s",
  },

  disabledButton: {
    opacity: 0.65,
    cursor: "not-allowed",
  },

  divider: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    margin: "30px 0",
    color: COLORS.muted,
    fontSize: 12,
  },

  dividerLine: {
    height: 1,
    flex: 1,
    background: COLORS.border,
  },

  registerText: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 13,
  },

  errorBanner: {
    background: COLORS.redLight,
    border: "1px solid #FECACA",
    color: COLORS.red,
    borderRadius: 9,
    padding: "13px 15px",
    fontSize: 12,
    lineHeight: 1.6,
    marginBottom: 22,
  },

  warningBanner: {
    background: "#FFFBEB",
    border: "1px solid #FDE68A",
    color: "#92400E",
    borderRadius: 9,
    padding: "13px 15px",
    fontSize: 12,
    lineHeight: 1.6,
    marginBottom: 22,
  },

  successIcon: {
    width: 64,
    height: 64,
    display: "grid",
    placeItems: "center",
    margin: "0 auto 24px",
    borderRadius: "50%",
    background: "#DCFCE7",
    color: COLORS.green,
    fontSize: 28,
  },
};

/* =========================================================
   3. VALIDATION
========================================================= */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(
  email: string,
): string | undefined {
  const value = email.trim();

  if (!value) {
    return "Vui lòng nhập địa chỉ email.";
  }

  if (value.length > 254) {
    return "Email không được vượt quá 254 ký tự.";
  }

  if (!EMAIL_PATTERN.test(value)) {
    return "Email không đúng định dạng.";
  }

  return undefined;
}

function validatePassword(
  password: string,
): string | undefined {
  if (!password) {
    return "Vui lòng nhập mật khẩu.";
  }

  if (password.length < 12 || password.length > 128) {
    return "Mật khẩu phải có từ 12 đến 128 ký tự.";
  }

  return undefined;
}

/* =========================================================
   4. ERROR HANDLING
========================================================= */

type ApiErrorShape = {
  code?: string;
  message?: string;
  response?: {
    status?: number;
    data?: {
      code?: string;
      message?: string;
    };
  };
};

const KNOWN_LOGIN_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "ACCOUNT_SUSPENDED",
  "RATE_LIMITED",
  "FORBIDDEN",
  "VALIDATION_ERROR",
  "INTERNAL_ERROR",
  "SESSION_UNAVAILABLE",
  "UNKNOWN",
];

function extractApiErrorCode(
  error: unknown,
): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const candidate = error as ApiErrorShape;

  const possibleCodes = [
    candidate.code,
    candidate.response?.data?.code,
    candidate.message,
  ];

  return possibleCodes.find(
    (value): value is string =>
      typeof value === "string" &&
      KNOWN_LOGIN_ERROR_CODES.includes(value),
  );
}

function getLoginErrorMessage(
  error: unknown,
): LoginFeedback {
  const code = extractApiErrorCode(error);

  switch (code) {
    case "INVALID_CREDENTIALS":
      return {
        code,
        message:
          "Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra và thử lại.",
        type: "error",
      };

    case "EMAIL_NOT_VERIFIED":
      return {
        code,
        message:
          "Email của bạn chưa được xác minh. Vui lòng kiểm tra hộp thư hoặc yêu cầu gửi lại email xác minh.",
        type: "warning",
      };

    case "ACCOUNT_SUSPENDED":
      return {
        code,
        message:
          "Tài khoản hiện không hoạt động. Vui lòng liên hệ bộ phận hỗ trợ.",
        type: "warning",
      };

    case "RATE_LIMITED":
      return {
        code,
        message:
          "Bạn đã đăng nhập quá nhiều lần. Vui lòng đợi trước khi thử lại.",
        type: "warning",
      };

    case "FORBIDDEN":
      return {
        code,
        message:
          "Tài khoản này không có quyền truy cập Student Workspace.",
        type: "error",
      };

    case "VALIDATION_ERROR":
      return {
        code,
        message: "Thông tin đăng nhập không hợp lệ.",
        type: "error",
      };

    case "SESSION_UNAVAILABLE":
      return {
        code,
        message:
          "Không thể xác minh phiên đăng nhập. Vui lòng thử lại.",
        type: "error",
      };

    case "INTERNAL_ERROR":
      return {
        code,
        message:
          "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.",
        type: "error",
      };

    default:
      return {
        code,
        message:
          "Không thể đăng nhập. Vui lòng kiểm tra kết nối và thử lại.",
        type: "error",
      };
  }
}

/* =========================================================
   5. MAIN COMPONENT
========================================================= */

export default function StudentLoginPage({
  onLogin,
  onNavigateToRegister,
  onNavigateToForgotPassword,
  onNavigateToHome,
  onLoginSuccess,
}: StudentLoginPageProps) {
  const id = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState<LoginErrors>({});

  const [serverError, setServerError] =
    useState<LoginFeedback | null>(null);

  const [success, setSuccess] = useState(false);

  /* -------------------------------------------------------
     VALIDATE FORM
  ------------------------------------------------------- */

  const validateForm = (): boolean => {
    const nextErrors: LoginErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };

    Object.keys(nextErrors).forEach((key) => {
      const errorKey = key as keyof LoginErrors;

      if (!nextErrors[errorKey]) {
        delete nextErrors[errorKey];
      }
    });

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  /* -------------------------------------------------------
     INPUT HANDLERS
  ------------------------------------------------------- */

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setServerError(null);
    setSuccess(false);

    if (errors.email) {
      setErrors((previous) => ({
        ...previous,
        email: validateEmail(value),
      }));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setServerError(null);
    setSuccess(false);

    if (errors.password) {
      setErrors((previous) => ({
        ...previous,
        password: validatePassword(value),
      }));
    }
  };

  /* -------------------------------------------------------
     SUBMIT
  ------------------------------------------------------- */

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setServerError(null);
    setSuccess(false);

    if (!validateForm()) {
      return;
    }

    if (loading) {
      return;
    }

    setLoading(true);

    try {
      const payload: StudentLoginPayload = {
        email: email.trim().toLowerCase(),
        password,
      };

      const result = await onLogin(payload);

      if (
        result.tokenType !== "Bearer" ||
        !result.accessToken ||
        !result.user?.id
      ) {
        throw new Error("INVALID_AUTH_RESPONSE");
      }

      if (result.user.role !== "STUDENT") {
        throw new Error("FORBIDDEN");
      }

      if (result.user.status !== "ACTIVE") {
        if (result.user.status === "PENDING_VERIFICATION") {
          throw new Error("EMAIL_NOT_VERIFIED");
        }

        throw new Error("ACCOUNT_SUSPENDED");
      }

      setSuccess(true);

      onLoginSuccess?.(result);
    } catch (error) {
      setServerError(getLoginErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  /* =======================================================
     6. SCREEN
  ======================================================= */

  return (
    <main style={styles.page}>
      {/* BRAND PANEL */}

      <aside style={styles.brandPanel}>
        <div style={styles.logo}>
          <span style={styles.logoIcon}>✦</span>
          <span>CareerMatch AI</span>
        </div>

        <div style={styles.brandContent}>
          <span style={styles.eyebrow}>
            WELCOME BACK
          </span>

          <h1 style={styles.brandTitle}>
            Mỗi cơ hội mới
            <br />
            bắt đầu từ bạn.
          </h1>

          <p style={styles.brandDescription}>
            Tiếp tục hành trình khám phá việc làm, phát
            triển kỹ năng và xây dựng tương lai nghề nghiệp
            cùng CareerMatch AI.
          </p>

          <div style={styles.statisticList}>
            <div style={styles.statistic}>
              <div style={styles.statisticValue}>
                AI Matching
              </div>
              <div style={styles.statisticLabel}>
                Gợi ý cơ hội phù hợp
              </div>
            </div>

            <div style={styles.statistic}>
              <div style={styles.statisticValue}>
                Skill Gap
              </div>
              <div style={styles.statisticLabel}>
                Phân tích kỹ năng
              </div>
            </div>

            <div style={styles.statistic}>
              <div style={styles.statisticValue}>
                Career Path
              </div>
              <div style={styles.statisticLabel}>
                Định hướng phát triển
              </div>
            </div>

            <div style={styles.statistic}>
              <div style={styles.statisticValue}>
                Your Choice
              </div>
              <div style={styles.statisticLabel}>
                Bạn là người quyết định
              </div>
            </div>
          </div>
        </div>

        <footer style={styles.footer}>
          © {new Date().getFullYear()} CareerMatch AI.
          All rights reserved.
        </footer>
      </aside>

      {/* LOGIN FORM */}

      <section style={styles.formPanel}>
        <div style={styles.formContainer}>
          <div style={styles.topBar}>
            <span
              style={{
                color: COLORS.muted,
                fontSize: 12,
              }}
            >
              Student Workspace
            </span>

            <button
              type="button"
              onClick={onNavigateToHome}
              style={{
                border: 0,
                background: "transparent",
                color: COLORS.blue,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ← Trang chủ
            </button>
          </div>

          <h2 style={styles.formTitle}>
            Chào mừng trở lại!
          </h2>

          <p style={styles.subtitle}>
            Đăng nhập vào tài khoản để tiếp tục hành trình
            phát triển sự nghiệp của bạn.
          </p>

          {/* SERVER FEEDBACK */}

          {serverError && (
            <div
              role="alert"
              aria-live="assertive"
              style={
                serverError.type === "warning"
                  ? styles.warningBanner
                  : styles.errorBanner
              }
            >
              {serverError.type === "warning" ? "⚠" : "✕"}{" "}
              {serverError.message}
            </div>
          )}

          {serverError?.code === "EMAIL_NOT_VERIFIED" && (
            <p
              style={{
                marginTop: -12,
                marginBottom: 20,
                fontSize: 12,
              }}
            >
              <a
                href="/resend-verification"
                style={styles.link}
              >
                Gửi lại email xác minh
              </a>
            </p>
          )}

          {success && (
            <div
              role="status"
              style={{
                padding: 12,
                marginBottom: 18,
                background: "#ECFDF3",
                border: "1px solid #BBF7D0",
                color: COLORS.green,
                borderRadius: 9,
                fontSize: 12,
              }}
            >
              Đăng nhập thành công. Đang chuyển đến
              Student Workspace...
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* EMAIL */}

            <div style={styles.field}>
              <label
                htmlFor={`${id}-email`}
                style={styles.label}
              >
                Địa chỉ email
              </label>

              <input
                id={`${id}-email`}
                type="email"
                autoComplete="username"
                autoFocus
                placeholder="example@email.com"
                maxLength={254}
                value={email}
                onChange={(event) =>
                  handleEmailChange(event.target.value)
                }
                aria-invalid={Boolean(errors.email)}
                aria-describedby={`${id}-email-error`}
                style={{
                  ...styles.input,
                  ...(errors.email
                    ? styles.inputError
                    : {}),
                }}
              />

              {errors.email && (
                <div
                  id={`${id}-email-error`}
                  role="alert"
                  style={styles.errorText}
                >
                  {errors.email}
                </div>
              )}
            </div>

            {/* PASSWORD */}

            <div style={styles.field}>
              <label
                htmlFor={`${id}-password`}
                style={styles.label}
              >
                Mật khẩu
              </label>

              <div style={styles.passwordWrapper}>
                <input
                  id={`${id}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu"
                  maxLength={128}
                  value={password}
                  onChange={(event) =>
                    handlePasswordChange(event.target.value)
                  }
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={`${id}-password-error`}
                  style={{
                    ...styles.input,
                    ...styles.passwordInput,
                    ...(errors.password
                      ? styles.inputError
                      : {}),
                  }}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((value) => !value)
                  }
                  style={styles.passwordToggle}
                  aria-label={
                    showPassword
                      ? "Ẩn mật khẩu"
                      : "Hiện mật khẩu"
                  }
                >
                  {showPassword ? "ẨN" : "HIỆN"}
                </button>
              </div>

              {errors.password && (
                <div
                  id={`${id}-password-error`}
                  role="alert"
                  style={styles.errorText}
                >
                  {errors.password}
                </div>
              )}

              <div style={styles.helperText}>
                Nhập mật khẩu đã sử dụng khi đăng ký tài khoản.
              </div>
            </div>

            {/* FORGOT PASSWORD */}

            <div style={styles.optionsRow}>
              <span style={styles.helperText}>
                Bảo mật tài khoản của bạn
              </span>

              <button
                type="button"
                onClick={onNavigateToForgotPassword}
                disabled={!onNavigateToForgotPassword}
                style={{
                  ...styles.link,
                  border: 0,
                  background: "transparent",
                  padding: 0,
                  opacity: onNavigateToForgotPassword
                    ? 1
                    : 0.5,
                }}
              >
                Quên mật khẩu?
              </button>
            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={loading || success}
              style={{
                ...styles.primaryButton,
                ...(loading || success
                  ? styles.disabledButton
                  : {}),
              }}
            >
              {loading
                ? "Đang xác thực..."
                : success
                  ? "Đăng nhập thành công"
                  : "Đăng nhập →"}
            </button>
          </form>

          {/* DIVIDER */}

          <div style={styles.divider}>
            <span style={styles.dividerLine} />
            <span>HOẶC</span>
            <span style={styles.dividerLine} />
          </div>

          {/* REGISTER */}

          <p style={styles.registerText}>
            Bạn chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={onNavigateToRegister}
              style={{
                ...styles.link,
                border: 0,
                background: "transparent",
                padding: 0,
              }}
            >
              Đăng ký ngay
            </button>
          </p>

          {/* SECURITY NOTE */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginTop: 45,
              color: COLORS.muted,
              fontSize: 11,
              lineHeight: 1.6,
              textAlign: "center",
            }}
          >
            <span aria-hidden="true">🔒</span>
            <span>
              Thông tin đăng nhập được xử lý an toàn.
            </span>
          </div>
        </div>
      </section>

      {/* RESPONSIVE */}

      <style>{`
        @media (max-width: 900px) {
          main {
            grid-template-columns: 1fr !important;
          }

          aside {
            display: none !important;
          }

          section {
            padding: 36px 22px !important;
          }
        }

        @media (max-width: 480px) {
          section {
            padding: 24px 18px !important;
          }
        }

        input:focus-visible {
          border-color: #2563EB !important;
          box-shadow: 0 0 0 3px rgba(37,99,235,.12);
        }

        button:focus-visible,
        a:focus-visible {
          outline: 3px solid rgba(37,99,235,.35);
          outline-offset: 3px;
        }

        button:hover:not(:disabled) {
          filter: brightness(.96);
        }
      `}</style>
    </main>
  );
}
