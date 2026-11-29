import { useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../shared/i18n";
import { AuthSpatialShell } from "./AuthSpatialShell";
import { AuthApiError, mapAuthApiError } from "./authApi";
import type { LoginRequest } from "./authTypes";
import type { AuthValidationErrors } from "./authValidation";
import { validateLoginRequest } from "./authValidation";
import { completeSignIn, requestedSignInWorkspace } from "./signInFlow";

function SignInPage() {
  const { tx } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [formError, setFormError] = useState("");
  const [showVerificationLink, setShowVerificationLink] = useState(false);
  const requestedWorkspace = requestedSignInWorkspace(window.location.search);
  const logoutWasUnconfirmed =
    new URLSearchParams(window.location.search).get("signout") ===
    "unconfirmed";

  function updateEmail(value: string) {
    setEmail(value);
    setFieldErrors((current) => ({ ...current, email: undefined }));
    setFormError("");
    setShowVerificationLink(false);
  }

  function updatePassword(value: string) {
    setPassword(value);
    setFieldErrors((current) => ({ ...current, password: undefined }));
    setFormError("");
    setShowVerificationLink(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;

    const input: LoginRequest = { email, password };
    const errors = validateLoginRequest(input);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("");
      return;
    }

    setFieldErrors({});
    setFormError("");
    submitLock.current = true;
    setIsSubmitting(true);
    try {
      const result = await completeSignIn(input, requestedWorkspace);
      if (result.status === "ready") {
        window.location.assign(result.destination);
        return;
      }
      if (result.status === "forbidden") {
        setFormError(
          "This account does not have access to the requested workspace.",
        );
      } else if (result.status === "unauthenticated") {
        setFormError("Sign-in could not be verified. Please try again.");
      } else {
        setFormError(
          "We could not verify your account right now. Check your connection and try again.",
        );
      }
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setShowVerificationLink(
        error instanceof AuthApiError && error.code === "EMAIL_NOT_VERIFIED",
      );
      setFormError(
        mapped.retryAfterSeconds
          ? `${mapped.message} Try again in ${mapped.retryAfterSeconds} seconds.`
          : mapped.message,
      );
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <AuthSpatialShell
      variant="sign-in"
      footnote={tx(
        "Protected workspace access is also enforced by the backend APIs.",
        "Quyền truy cập không gian làm việc được bảo vệ và xác thực từ máy chủ.",
      )}
    >
      <div className="mb-7">
        <p className="text-sm font-semibold text-[var(--cm-accent)]">
          {tx(
            "Student, Employer and Admin workspaces",
            "Không gian Sinh viên, Nhà tuyển dụng & Quản trị",
          )}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--cm-ink)] sm:text-3xl">
          {tx("Sign in to your account", "Đăng nhập tài khoản")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--cm-muted)]">
          {tx(
            "Your account role is verified securely before opening a workspace.",
            "Vai trò tài khoản được xác minh an toàn trước khi mở không gian làm việc.",
          )}
        </p>
      </div>

      {logoutWasUnconfirmed ? (
        <div
          className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
          role="status"
        >
          The server could not confirm sign out because the connection failed.
          The local access token was cleared; check your connection before
          continuing.
        </div>
      ) : null}

      <form
        className="space-y-5"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div>
          <label
            className="mb-2 block text-sm font-semibold text-slate-800"
            htmlFor="sign-in-email"
          >
            Email address
          </label>
          <input
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            className="field"
            id="sign-in-email"
            type="email"
            name="email"
            value={email}
            onChange={(event) => updateEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "sign-in-email-error" : undefined
            }
            required
          />
          {fieldErrors.email ? (
            <p
              className="mt-2 text-sm font-medium text-rose-700"
              id="sign-in-email-error"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label
              className="text-sm font-semibold text-slate-800"
              htmlFor="sign-in-password"
            >
              Password
            </label>
            <a
              className="rounded text-sm font-semibold text-[#007c5a] underline-offset-4 hover:underline"
              href="/forgot-password"
            >
              Forgot password?
            </a>
          </div>
          <div className="relative">
            <input
              autoComplete="current-password"
              enterKeyHint="done"
              className="field pr-14"
              id="sign-in-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={password}
              onChange={(event) => updatePassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "sign-in-password-error" : undefined
              }
              required
            />
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-1 right-1 inline-grid min-h-10 min-w-10 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" size={18} />
              ) : (
                <Eye aria-hidden="true" size={18} />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p
              className="mt-2 text-sm font-medium text-rose-700"
              id="sign-in-password-error"
            >
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        {formError ? (
          <div
            aria-live="assertive"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
            role="alert"
          >
            {formError}
          </div>
        ) : null}
        {showVerificationLink ? (
          <a
            className="-mt-3 inline-flex min-h-10 items-center rounded-lg text-sm font-semibold text-[#006b4e] underline-offset-4 hover:underline"
            href="/resend-verification"
          >
            Resend verification email
          </a>
        ) : null}

        <Button className="w-full" disabled={isSubmitting} size="lg" type="submit">
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
          ) : null}
          {isSubmitting ? "Verifying account..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#5c6672]">
        New to CareerMatch?{" "}
        <a
          className="font-semibold text-[#006b4e] underline underline-offset-4 hover:text-[#004f39]"
          href={`/register${requestedWorkspace === "EMPLOYER" ? "?role=EMPLOYER" : ""}`}
        >
          Create an account
        </a>
      </p>
      {requestedWorkspace === "STUDENT" ? (
        <p className="mt-4 text-center text-sm">
          <a className="font-semibold text-[#006b4e] underline" href="/student?auth=login">
            Open Student sign-in
          </a>
        </p>
      ) : null}
      <p className="mt-6 border-t border-slate-200/80 pt-5 text-center text-xs leading-5 text-slate-500">
        Admin access is assigned by the organization. This page does not provide
        Admin registration or role selection.
      </p>
    </AuthSpatialShell>
  );
}

export { SignInPage };
