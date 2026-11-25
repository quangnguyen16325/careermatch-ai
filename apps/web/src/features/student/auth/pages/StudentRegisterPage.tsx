
import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

import type { StudentRegistrationResult } from "../studentAuthService";

/* =========================================================
   1. TYPES
========================================================= */

export interface StudentRegisterPayload {
  email: string;
  password: string;
  role: "STUDENT";
  fullName: string;
}

export type StudentRegisterResult = StudentRegistrationResult;

export interface StudentRegisterPageProps {
  onRegister: (
    payload: StudentRegisterPayload,
  ) => Promise<StudentRegisterResult>;

  onNavigateToLogin?: () => void;
  onNavigateToHome?: () => void;
}

type RegisterErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
};

type PasswordStrength = {
  score: number;
  label: string;
  color: string;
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
  greenLight: "#ECFDF3",
  red: "#DC2626",
  redLight: "#FEF2F2",
  text: "#172B4D",
  muted: "#64748B",
  border: "#DCE4EF",
  background: "#F8FAFC",
  white: "#FFFFFF",
};

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "grid",
    gridTemplateColumns: "minmax(0, 0.95fr) minmax(0, 1.05fr)",
    background: COLORS.white,
    fontFamily:
      'Roboto, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    color: COLORS.text,
  },

  brandPanel: {
    background:
      "linear-gradient(145deg, #102D4C 0%, #153B65 55%, #2563EB 120%)",
    color: COLORS.white,
    padding: "64px 8%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
  },

  brandContent: {
    maxWidth: 540,
    position: "relative",
    zIndex: 1,
    margin: "auto",
  },

  logo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    fontSize: 22,
    fontWeight: 800,
    letterSpacing: "-0.6px",
  },

  logoIcon: {
    width: 42,
    height: 42,
    display: "grid",
    placeItems: "center",
    borderRadius: 13,
    background: COLORS.white,
    color: COLORS.blue,
    fontSize: 22,
  },

  brandTitle: {
    fontSize: "clamp(32px, 4vw, 48px)",
    lineHeight: 1.15,
    letterSpacing: "-1.5px",
    margin: "55px 0 20px",
    fontWeight: 800,
  },

  brandDescription: {
    color: "#D8E7FA",
    fontSize: 16,
    lineHeight: 1.8,
    maxWidth: 470,
  },

  featureList: {
    display: "grid",
    gap: 22,
    marginTop: 48,
  },

  feature: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14,
  },

  featureIcon: {
    width: 40,
    height: 40,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    borderRadius: 12,
    background: "rgba(255,255,255,0.13)",
    fontSize: 18,
  },

  featureText: {
    fontSize: 14,
    color: "#E4EEFA",
    lineHeight: 1.6,
  },

  footer: {
    color: "#B8CDE5",
    fontSize: 12,
    position: "relative",
    zIndex: 1,
  },

  formPanel: {
    padding: "42px 7%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: COLORS.white,
  },

  formContainer: {
    width: "100%",
    maxWidth: 500,
  },

  formTitle: {
    fontSize: 32,
    fontWeight: 800,
    letterSpacing: "-1px",
    margin: "0 0 10px",
    color: COLORS.navyDark,
  },

  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 1.7,
    marginBottom: 28,
  },

  field: {
    marginBottom: 19,
  },

  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 8,
    color: COLORS.text,
  },

  input: {
    width: "100%",
    height: 48,
    boxSizing: "border-box",
    padding: "0 14px",
    borderRadius: 9,
    border: `1px solid ${COLORS.border}`,
    outline: "none",
    background: COLORS.white,
    fontSize: 14,
    color: COLORS.text,
    transition: "border-color 0.2s, box-shadow 0.2s",
  },

  inputError: {
    borderColor: COLORS.red,
    background: "#FFFAFA",
  },

  passwordWrapper: {
    position: "relative",
  },

  passwordInput: {
    paddingRight: 75,
  },

  passwordToggle: {
    position: "absolute",
    right: 12,
    top: "50%",
    transform: "translateY(-50%)",
    border: 0,
    background: "transparent",
    color: COLORS.blue,
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 700,
  },

  errorText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 1.5,
  },

  helperText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
    lineHeight: 1.5,
  },

  primaryButton: {
    width: "100%",
    height: 50,
    border: 0,
    borderRadius: 9,
    background: COLORS.blue,
    color: COLORS.white,
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
    transition: "background 0.2s",
  },

  disabledButton: {
    opacity: 0.65,
    cursor: "not-allowed",
  },

  divider: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    margin: "23px 0",
    color: COLORS.muted,
    fontSize: 12,
  },

  dividerLine: {
    height: 1,
    flex: 1,
    background: COLORS.border,
  },

  bottomText: {
    textAlign: "center",
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 22,
  },

  link: {
    color: COLORS.blue,
    fontWeight: 700,
    textDecoration: "none",
    cursor: "pointer",
  },

  checkboxRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    fontSize: 12,
    lineHeight: 1.6,
    marginBottom: 20,
    color: COLORS.muted,
  },

  strengthContainer: {
    marginTop: 9,
  },

  strengthBars: {
    display: "flex",
    gap: 5,
  },

  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 5,
    background: COLORS.border,
  },

  strengthLabel: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 11,
    marginTop: 7,
  },

  successPanel: {
    padding: 26,
    borderRadius: 14,
    background: COLORS.greenLight,
    border: "1px solid #BBF7D0",
    textAlign: "center",
  },

  successIcon: {
    width: 58,
    height: 58,
    margin: "0 auto 18px",
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background: "#D1FAE5",
    color: COLORS.green,
    fontSize: 28,
  },

  errorBanner: {
    padding: "12px 14px",
    borderRadius: 9,
    background: COLORS.redLight,
    border: "1px solid #FECACA",
    color: COLORS.red,
    fontSize: 12,
    lineHeight: 1.6,
    marginBottom: 18,
  },
};

/* =========================================================
   3. VALIDATION UTILITIES
========================================================= */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): string | undefined {
  const normalized = email.trim();

  if (!normalized) {
    return "Vui lòng nhập địa chỉ email.";
  }

  if (normalized.length > 254) {
    return "Email không được vượt quá 254 ký tự.";
  }

  if (!EMAIL_PATTERN.test(normalized)) {
    return "Địa chỉ email không đúng định dạng.";
  }

  return undefined;
}

function validateFullName(
  fullName: string,
): string | undefined {
  const value = fullName.trim();

  if (!value) {
    return "Vui lòng nhập họ và tên.";
  }

  if (value.length > 120) {
    return "Họ và tên không được vượt quá 120 ký tự.";
  }

  return undefined;
}

function validatePassword(
  password: string,
): string | undefined {
  if (!password) {
    return "Vui lòng nhập mật khẩu.";
  }

  if (password.length < 12) {
    return "Mật khẩu phải có ít nhất 12 ký tự.";
  }

  if (password.length > 128) {
    return "Mật khẩu không được vượt quá 128 ký tự.";
  }

  return undefined;
}

function getPasswordStrength(
  password: string,
): PasswordStrength {
  if (!password) {
    return {
      score: 0,
      label: "Chưa nhập mật khẩu",
      color: COLORS.border,
    };
  }

  let score = 0;

  if (password.length >= 12) score++;
  if (password.length >= 16) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) {
    return {
      score: 1,
      label: "Yếu",
      color: COLORS.red,
    };
  }

  if (score <= 4) {
    return {
      score: 2,
      label: "Trung bình",
      color: "#D97706",
    };
  }

  return {
    score: 3,
    label: "Tốt",
    color: COLORS.green,
  };
}

/* =========================================================
   4. SERVER ERROR MAPPING
========================================================= */

function getRegisterErrorMessage(error: unknown): string {
  const candidate = error as {
    code?: string;
    message?: string;
    response?: {
      data?: {
        code?: string;
        message?: string;
      };
    };
  };

  const code =
    candidate?.code ??
    candidate?.response?.data?.code ??
    candidate?.message;

  const messages: Record<string, string> = {
    EMAIL_ALREADY_EXISTS:
      "Email này đã được sử dụng. Hãy đăng nhập hoặc sử dụng email khác.",

    VALIDATION_ERROR:
      "Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại.",

    RATE_LIMITED:
      "Bạn đã thực hiện quá nhiều yêu cầu. Vui lòng thử lại sau.",

    INTERNAL_ERROR:
      "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",

    EMAIL_INVALID:
      "Địa chỉ email không hợp lệ.",

    PASSWORD_INVALID:
      "Mật khẩu không đáp ứng yêu cầu bảo mật.",
  };

  if (code && messages[code]) {
    return messages[code];
  }

  return (
    candidate?.response?.data?.message ??
    "Không thể đăng ký tài khoản. Vui lòng kiểm tra kết nối và thử lại."
  );
}

/* =========================================================
   5. MAIN COMPONENT
========================================================= */

export default function StudentRegisterPage({
  onRegister,
  onNavigateToLogin,
  onNavigateToHome,
}: StudentRegisterPageProps) {
  const id = useId();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [errors, setErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState("");

  const [registeredEmail, setRegisteredEmail] = useState("");

  const [verificationRequested, setVerificationRequested] =
    useState(false);

  const strength = useMemo(
    () => getPasswordStrength(password),
    [password],
  );

  /* -------------------------------------------------------
     VALIDATION
  ------------------------------------------------------- */

  const validateForm = (): boolean => {
    const nextErrors: RegisterErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
    };

    if (!confirmPassword) {
      nextErrors.confirmPassword =
        "Vui lòng xác nhận mật khẩu.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword =
        "Mật khẩu xác nhận không trùng khớp.";
    }

    if (!acceptedTerms) {
      nextErrors.terms =
        "Bạn cần đồng ý với điều khoản sử dụng.";
    }

    Object.keys(nextErrors).forEach((key) => {
      const errorKey = key as keyof RegisterErrors;

      if (!nextErrors[errorKey]) {
        delete nextErrors[errorKey];
      }
    });

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  /* -------------------------------------------------------
     FIELD CHANGE HANDLERS
  ------------------------------------------------------- */

  const handleFullNameChange = (value: string) => {
    setFullName(value);
    setServerError("");

    if (errors.fullName) {
      setErrors((previous) => ({
        ...previous,
        fullName: validateFullName(value),
      }));
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setServerError("");

    if (errors.email) {
      setErrors((previous) => ({
        ...previous,
        email: validateEmail(value),
      }));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setServerError("");

    if (errors.password) {
      setErrors((previous) => ({
        ...previous,
        password: validatePassword(value),
      }));
    }

    if (confirmPassword && value !== confirmPassword) {
      setErrors((previous) => ({
        ...previous,
        confirmPassword:
          "Mật khẩu xác nhận không trùng khớp.",
      }));
    } else {
      setErrors((previous) => ({
        ...previous,
        confirmPassword: undefined,
      }));
    }
  };

  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);

    setErrors((previous) => ({
      ...previous,
      confirmPassword:
        value && value !== password
          ? "Mật khẩu xác nhận không trùng khớp."
          : undefined,
    }));
  };

  /* -------------------------------------------------------
     SUBMIT
  ------------------------------------------------------- */

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setServerError("");

    if (!validateForm()) {
      return;
    }

    if (loading) {
      return;
    }

    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const payload: StudentRegisterPayload = {
        email: normalizedEmail,
        password,
        role: "STUDENT",
        fullName: fullName.trim(),
      };

      const result = await onRegister(payload);

      setRegisteredEmail(normalizedEmail);
      setVerificationRequested(
        result.verificationRequested,
      );
      setSubmitted(true);
    } catch (error) {
      setServerError(getRegisterErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  /* =======================================================
     6. SUCCESS STATE
  ======================================================= */

  if (submitted) {
    return (
      <main style={styles.page}>
        <section style={styles.formPanel}>
          <div style={styles.formContainer}>
            <div
              style={{
                ...styles.successPanel,
                ...(verificationRequested
                  ? {}
                  : {
                      background: "#FFFBEB",
                      border: "1px solid #FDE68A",
                    }),
              }}
            >
              <div
                style={{
                  ...styles.successIcon,
                  ...(verificationRequested
                    ? {}
                    : {
                        background: "#FEF3C7",
                        color: "#92400E",
                      }),
                }}
              >
                {verificationRequested ? "✓" : "!"}
              </div>

              <h1
                style={{
                  fontSize: 25,
                  color: verificationRequested
                    ? COLORS.green
                    : "#92400E",
                  margin: "0 0 12px",
                }}
              >
                {verificationRequested
                  ? "Đăng ký thành công!"
                  : "Tài khoản đã được tạo"}
              </h1>

              <p
                style={{
                  fontSize: 14,
                  lineHeight: 1.8,
                  color: COLORS.text,
                }}
              >
                {verificationRequested
                  ? "Tài khoản CareerMatch AI của bạn đã được tạo. Vui lòng kiểm tra email để xác minh tài khoản trước khi đăng nhập."
                  : "Tài khoản CareerMatch AI đã được tạo, nhưng hệ thống chưa gửi được email xác minh. Bạn có thể yêu cầu gửi lại email xác minh."}
              </p>

              <p
                style={{
                  fontWeight: 700,
                  overflowWrap: "anywhere",
                  margin: "18px 0",
                }}
              >
                {registeredEmail}
              </p>

              <p
                style={{
                  fontSize: 12,
                  color: COLORS.muted,
                  lineHeight: 1.7,
                }}
              >
                Nếu không thấy email, hãy kiểm tra thư mục
                Spam hoặc Junk. Không chia sẻ liên kết xác
                minh với người khác.
              </p>

              {!verificationRequested && (
                <p
                  style={{
                    fontSize: 13,
                    marginTop: 18,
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
            </div>

            <button
              type="button"
              style={{
                ...styles.primaryButton,
                marginTop: 22,
              }}
              onClick={onNavigateToLogin}
              disabled={!onNavigateToLogin}
            >
              Quay lại đăng nhập
            </button>
          </div>
        </section>
      </main>
    );
  }

  /* =======================================================
     7. REGISTER SCREEN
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
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: "#BFDBFE",
              letterSpacing: 2,
            }}
          >
            YOUR CAREER STARTS HERE
          </span>

          <h1 style={styles.brandTitle}>
            Khám phá tiềm năng.
            <br />
            Xây dựng sự nghiệp.
          </h1>

          <p style={styles.brandDescription}>
            Tạo tài khoản để khám phá cơ hội việc làm phù
            hợp, đánh giá kỹ năng và từng bước xây dựng
            con đường sự nghiệp của bạn.
          </p>

          <div style={styles.featureList}>
            {[
              {
                icon: "✧",
                title: "Việc làm phù hợp",
                description:
                  "Khám phá cơ hội dựa trên hồ sơ và năng lực.",
              },
              {
                icon: "◎",
                title: "Hiểu rõ năng lực",
                description:
                  "Theo dõi mức độ phù hợp và kỹ năng cần cải thiện.",
              },
              {
                icon: "↗",
                title: "Chủ động phát triển",
                description:
                  "Bạn là người quyết định hành trình nghề nghiệp.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                style={styles.feature}
              >
                <div style={styles.featureIcon}>
                  {feature.icon}
                </div>

                <div style={styles.featureText}>
                  <strong>{feature.title}</strong>
                  <div>{feature.description}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <footer style={styles.footer}>
          © {new Date().getFullYear()} CareerMatch AI.
          All rights reserved.
        </footer>
      </aside>

      {/* FORM PANEL */}

      <section style={styles.formPanel}>
        <div style={styles.formContainer}>
          <div
            style={{
              marginBottom: 24,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: COLORS.muted,
              }}
            >
              Dành cho ứng viên
            </span>

            <button
              type="button"
              onClick={onNavigateToHome}
              style={{
                border: 0,
                background: "transparent",
                color: COLORS.blue,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              Trang chủ
            </button>
          </div>

          <h2 style={styles.formTitle}>
            Tạo tài khoản
          </h2>

          <p style={styles.subtitle}>
            Bắt đầu hành trình nghề nghiệp của bạn cùng
            CareerMatch AI.
          </p>

          {serverError && (
            <div
              role="alert"
              aria-live="assertive"
              style={styles.errorBanner}
            >
              ⚠ {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* FULL NAME */}

            <div style={styles.field}>
              <label
                htmlFor={`${id}-full-name`}
                style={styles.label}
              >
                Họ và tên{" "}
                <span style={{ color: COLORS.red }}>*</span>
              </label>

              <input
                id={`${id}-full-name`}
                type="text"
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                maxLength={120}
                value={fullName}
                onChange={(event) =>
                  handleFullNameChange(event.target.value)
                }
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={`${id}-name-error`}
                style={{
                  ...styles.input,
                  ...(errors.fullName
                    ? styles.inputError
                    : {}),
                }}
              />

              {errors.fullName && (
                <div
                  id={`${id}-name-error`}
                  role="alert"
                  style={styles.errorText}
                >
                  {errors.fullName}
                </div>
              )}
            </div>

            {/* EMAIL */}

            <div style={styles.field}>
              <label
                htmlFor={`${id}-email`}
                style={styles.label}
              >
                Địa chỉ email{" "}
                <span style={{ color: COLORS.red }}>*</span>
              </label>

              <input
                id={`${id}-email`}
                type="email"
                autoComplete="email"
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
                Mật khẩu{" "}
                <span style={{ color: COLORS.red }}>*</span>
              </label>

              <div style={styles.passwordWrapper}>
                <input
                  id={`${id}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Nhập mật khẩu"
                  maxLength={128}
                  value={password}
                  onChange={(event) =>
                    handlePasswordChange(event.target.value)
                  }
                  aria-invalid={Boolean(errors.password)}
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
                  style={styles.passwordToggle}
                  onClick={() =>
                    setShowPassword((value) => !value)
                  }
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
                <div role="alert" style={styles.errorText}>
                  {errors.password}
                </div>
              )}

              <div style={styles.helperText}>
                Mật khẩu phải có từ 12 đến 128 ký tự.
              </div>

              <div style={styles.strengthContainer}>
                <div style={styles.strengthBars}>
                  {[1, 2, 3].map((level) => (
                    <div
                      key={level}
                      style={{
                        ...styles.strengthBar,
                        background:
                          strength.score >= level
                            ? strength.color
                            : COLORS.border,
                      }}
                    />
                  ))}
                </div>

                <div style={styles.strengthLabel}>
                  <span>Độ mạnh mật khẩu</span>
                  <strong style={{ color: strength.color }}>
                    {strength.label}
                  </strong>
                </div>
              </div>
            </div>

            {/* CONFIRM PASSWORD */}

            <div style={styles.field}>
              <label
                htmlFor={`${id}-confirm-password`}
                style={styles.label}
              >
                Xác nhận mật khẩu{" "}
                <span style={{ color: COLORS.red }}>*</span>
              </label>

              <div style={styles.passwordWrapper}>
                <input
                  id={`${id}-confirm-password`}
                  type={
                    showConfirmPassword ? "text" : "password"
                  }
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu"
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(event) =>
                    handleConfirmPasswordChange(
                      event.target.value,
                    )
                  }
                  aria-invalid={Boolean(
                    errors.confirmPassword,
                  )}
                  style={{
                    ...styles.input,
                    ...styles.passwordInput,
                    ...(errors.confirmPassword
                      ? styles.inputError
                      : {}),
                  }}
                />

                <button
                  type="button"
                  style={styles.passwordToggle}
                  onClick={() =>
                    setShowConfirmPassword((value) => !value)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Ẩn xác nhận mật khẩu"
                      : "Hiện xác nhận mật khẩu"
                  }
                >
                  {showConfirmPassword ? "ẨN" : "HIỆN"}
                </button>
              </div>

              {errors.confirmPassword && (
                <div role="alert" style={styles.errorText}>
                  {errors.confirmPassword}
                </div>
              )}
            </div>

            {/* TERMS */}

            <div>
              <label style={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) =>
                    setAcceptedTerms(event.target.checked)
                  }
                  style={{
                    marginTop: 3,
                    accentColor: COLORS.blue,
                  }}
                />

                <span>
                  Tôi đồng ý với{" "}
                  <a href="/terms" style={styles.link}>
                    Điều khoản sử dụng
                  </a>{" "}
                  và{" "}
                  <a href="/privacy" style={styles.link}>
                    Chính sách bảo mật
                  </a>{" "}
                  của CareerMatch AI.
                </span>
              </label>

              {errors.terms && (
                <div
                  role="alert"
                  style={{
                    ...styles.errorText,
                    marginTop: -12,
                    marginBottom: 16,
                  }}
                >
                  {errors.terms}
                </div>
              )}
            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.primaryButton,
                ...(loading ? styles.disabledButton : {}),
              }}
            >
              {loading
                ? "Đang tạo tài khoản..."
                : "Tạo tài khoản Student →"}
            </button>
          </form>

          <div style={styles.divider}>
            <span style={styles.dividerLine} />
            <span>ĐÃ CÓ TÀI KHOẢN?</span>
            <span style={styles.dividerLine} />
          </div>

          <p style={styles.bottomText}>
            Bạn đã có tài khoản?{" "}
            <button
              type="button"
              onClick={onNavigateToLogin}
              style={{
                ...styles.link,
                border: 0,
                background: "transparent",
                padding: 0,
              }}
            >
              Đăng nhập ngay
            </button>
          </p>

          <p
            style={{
              textAlign: "center",
              color: COLORS.muted,
              fontSize: 11,
              marginTop: 30,
            }}
          >
            Bảo mật thông tin · Quyền riêng tư · CareerMatch AI
          </p>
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
            padding: 25px 18px !important;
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
