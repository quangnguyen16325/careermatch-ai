import { useUiCopy } from "../../../../shared/i18n/uiCopy";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  mapAuthApiError,
  resendVerification,
} from "../../../auth/authApi";

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "32px 16px",
    background: "#F8FAFC",
    fontFamily: "Roboto, Arial, sans-serif",
    color: "#153B65",
  } as const,
  card: {
    width: "100%",
    maxWidth: "460px",
    padding: "36px",
    background: "#FFFFFF",
    border: "1px solid #E2E8F0",
    borderRadius: "18px",
    boxShadow: "0 12px 35px rgba(15, 23, 42, 0.07)",
  } as const,
  logo: {
    marginBottom: "28px",
    fontSize: "23px",
    fontWeight: 800,
    letterSpacing: "-0.7px",
    color: "#153B65",
  } as const,
  title: {
    margin: "0 0 10px",
    fontSize: "27px",
    lineHeight: 1.25,
    fontWeight: 750,
    color: "#153B65",
  } as const,
  description: {
    margin: "0 0 26px",
    fontSize: "14px",
    lineHeight: 1.65,
    color: "#64748B",
  } as const,
  label: {
    display: "block",
    marginBottom: "8px",
    fontSize: "13px",
    fontWeight: 650,
    color: "#334155",
  } as const,
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px 14px",
    border: "1px solid #CBD5E1",
    borderRadius: "9px",
    outline: "none",
    fontSize: "14px",
    color: "#153B65",
    background: "#FFFFFF",
  } as const,
  button: {
    width: "100%",
    marginTop: "20px",
    padding: "14px 18px",
    border: "none",
    borderRadius: "9px",
    background: "#2563EB",
    color: "#FFFFFF",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  } as const,
  link: {
    color: "#2563EB",
    fontSize: "14px",
    fontWeight: 600,
    textDecoration: "none",
  } as const,
  message: {
    marginTop: "18px",
    padding: "12px 14px",
    borderRadius: "9px",
    fontSize: "13px",
    lineHeight: 1.6,
  } as const,
};

function Message({
  type,
  children,
}: {
  type: "success" | "error";
  children: ReactNode;
}) {
  const isSuccess = type === "success";

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      style={{
        ...styles.message,
        background: isSuccess ? "#ECFDF5" : "#FEF2F2",
        color: isSuccess ? "#166534" : "#B91C1C",
        border: isSuccess ? "1px solid #BBF7D0" : "1px solid #FECACA",
      }}
    >
      {children}
    </div>
  );
}

/**
 * Resend verification email.
 * Calls POST /auth/resend-verification.
 */
export function StudentResendVerificationPage() {
  const ui = useUiCopy();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");
    setSubmitted(false);

    try {
      await resendVerification({
        email: normalizedEmail,
      });

      setSubmitted(true);
} catch (requestError) {
  setError(mapAuthApiError(requestError).message);
} finally {
  setLoading(false);
}
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.logo}>CareerMatch AI</div>

        <h1 style={styles.title}>{ui("Resend verification email")}</h1>

        <p style={styles.description}>
          {ui("Enter the email address you used to register. If your account is eligible, we will send you a new verification link.")}
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="verification-email" style={styles.label}>
            {ui("Email address")}
          </label>

          <input
            id="verification-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={ui("Enter your email address")}
            style={styles.input}
            disabled={loading}
          />

          <button type="submit" style={styles.button} disabled={loading}>
            {loading ? ui("Sending...") : ui("Resend Verification Email")}
          </button>
        </form>

        {error && <Message type="error">{ui(error)}</Message>}

        {submitted && (
          <Message type="success">
            {ui("If an eligible account exists for this email address, a new verification email will be sent. Please check your inbox and spam folder.")}
          </Message>
        )}

        <div
          style={{
            marginTop: "26px",
            textAlign: "center",
            fontSize: "13px",
            color: "#64748B",
          }}
        >
          <a href="/sign-in.html" style={styles.link}>
            {ui("Back to Sign In")}
          </a>
        </div>
      </section>
    </main>
  );
}
