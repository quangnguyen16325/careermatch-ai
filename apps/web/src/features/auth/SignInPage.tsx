import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../shared/i18n";
import { AuthSpatialShell } from "./AuthSpatialShell";
import { AuthApiError, mapAuthApiError, logout } from "./authApi";
import type { LoginRequest } from "./authTypes";
import type { AuthValidationErrors } from "./authValidation";
import { validateLoginRequest } from "./authValidation";
import { completeSignIn, requestedSignInWorkspace } from "./signInFlow";
import { getWorkspaceSession } from "./workspaceSession";

const ROLE_DESTINATION: Record<string, { href: string; en: string; vi: string }> = {
  STUDENT: { href: "/student", en: "Student workspace", vi: "Không gian Sinh viên" },
  EMPLOYER: { href: "/employer", en: "Employer workspace", vi: "Không gian Nhà tuyển dụng" },
  ADMIN: { href: "/admin", en: "Admin workspace", vi: "Không gian Quản trị" },
};

function SignInPage() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [formError, setFormError] = useState("");
  const [actualWorkspace, setActualWorkspace] = useState<{ href: string; en: string; vi: string } | null>(null);
  const [showVerificationLink, setShowVerificationLink] = useState(false);
  const requestedWorkspace = requestedSignInWorkspace(window.location.search);
  const requestedMeta = requestedWorkspace ? ROLE_DESTINATION[requestedWorkspace] : null;
  const logoutWasUnconfirmed =
    new URLSearchParams(window.location.search).get("signout") ===
    "unconfirmed";

  const [signoutState, setSignoutState] = useState<"checking" | "confirmed" | "unconfirmed">(
    logoutWasUnconfirmed ? "checking" : "confirmed",
  );

  useEffect(() => {
    if (!logoutWasUnconfirmed) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let active = true;
    void logout((url, init) => fetch(url, { ...init, signal: controller.signal }))
      .then(() => {
        if (!active) return;
        setSignoutState("confirmed");
        const url = new URL(window.location.href);
        url.searchParams.delete("signout");
        window.history.replaceState(null, "", url.pathname + url.search);
      })
      .catch(() => { if (active) setSignoutState("unconfirmed"); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [logoutWasUnconfirmed]);

  function updateEmail(value: string) {
    setEmail(value);
    setFieldErrors((current) => ({ ...current, email: undefined }));
    setFormError("");
    setActualWorkspace(null);
    setShowVerificationLink(false);
  }

  function updatePassword(value: string) {
    setPassword(value);
    setFieldErrors((current) => ({ ...current, password: undefined }));
    setFormError("");
    setActualWorkspace(null);
    setShowVerificationLink(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signoutState === "checking" || submitLock.current) return;

    const input: LoginRequest = { email, password };
    const errors = validateLoginRequest(input);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("");
      setActualWorkspace(null);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setActualWorkspace(null);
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
          tx(
            "This account does not have access to the requested workspace.",
            "Tài khoản này không thuộc không gian làm việc bạn đang chọn.",
          ),
        );
        const session = await getWorkspaceSession().catch(() => null);
        if (session?.status === "authenticated" && ROLE_DESTINATION[session.role]) {
          setActualWorkspace(ROLE_DESTINATION[session.role]);
        }
      } else if (result.status === "unauthenticated") {
        setFormError(
          tx(
            "Sign-in could not be verified. Please try again.",
            "Không thể xác minh phiên đăng nhập. Vui lòng thử lại.",
          ),
        );
      } else {
        setFormError(
          tx(
            "We could not verify your account right now. Check your connection and try again.",
            "Hiện không thể xác minh tài khoản. Hãy kiểm tra kết nối mạng và thử lại.",
          ),
        );
      }
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setShowVerificationLink(
        error instanceof AuthApiError && error.code === "EMAIL_NOT_VERIFIED",
      );
      setFormError(
        mapped.retryAfterSeconds
          ? `${mapped.message} ${tx(`Try again in ${mapped.retryAfterSeconds} seconds.`, `Thử lại sau ${mapped.retryAfterSeconds} giây.`)}`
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

      {signoutState !== "confirmed" ? (
        <div
          className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
          role="status"
        >
          {signoutState === "checking" ? tx(
            "Confirming sign out with the server…",
            "Đang xác nhận đăng xuất với máy chủ…",
          ) : tx(
            "Sign out could not be confirmed. Check your connection and reload this page to retry.",
            "Chưa xác nhận được việc đăng xuất. Hãy kiểm tra kết nối và tải lại trang để thử lại.",
          )}
        </div>
      ) : null}

      {requestedMeta ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--cm-muted)]">
          <span>
            {tx("Target workspace:", "Không gian đích:")}{" "}
            <strong className="text-[var(--cm-ink)]">
              {tx(requestedMeta.en, requestedMeta.vi)}
            </strong>
          </span>
          <a
            className="font-semibold text-[var(--cm-accent)] hover:underline"
            href="/sign-in"
          >
            {tx("Sign in with any role", "Đăng nhập tự động theo vai trò")}
          </a>
        </div>
      ) : null}

      <form
        className="space-y-5"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div>
          <label
            className="mb-2 block text-sm font-semibold text-[var(--cm-ink-secondary)]"
            htmlFor="sign-in-email"
          >
            {tx("Email address", "Địa chỉ email")}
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
              {ui(fieldErrors.email)}
            </p>
          ) : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label
              className="text-sm font-semibold text-[var(--cm-ink-secondary)]"
              htmlFor="sign-in-password"
            >
              {tx("Password", "Mật khẩu")}
            </label>
            <a
              className="rounded text-sm font-semibold text-[var(--cm-accent)] underline-offset-4 hover:underline"
              href="/forgot-password"
            >
              {tx("Forgot password?", "Quên mật khẩu?")}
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
              aria-label={
                showPassword
                  ? tx("Hide password", "Ẩn mật khẩu")
                  : tx("Show password", "Hiện mật khẩu")
              }
              aria-pressed={showPassword}
              className="absolute inset-y-1 right-1 inline-grid min-h-10 min-w-10 cursor-pointer place-items-center rounded-lg text-[var(--cm-muted)] hover:bg-[var(--cm-surface-subtle)]"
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
              {ui(fieldErrors.password)}
            </p>
          ) : null}
        </div>

        {formError ? (
          <div
            aria-live="assertive"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
            role="alert"
          >
            {ui(formError)}
          </div>
        ) : null}
        {actualWorkspace ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-950">
            <span>
              {tx(
                `Your account is signed in to ${actualWorkspace.en}.`,
                `Tài khoản của bạn đã đăng nhập vào ${actualWorkspace.vi}.`,
              )}
            </span>
            <a
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
              href={actualWorkspace.href}
            >
              {tx(`Open ${actualWorkspace.en}`, `Mở ${actualWorkspace.vi}`)}
              <ArrowRight aria-hidden="true" size={14} />
            </a>
          </div>
        ) : null}
        {showVerificationLink ? (
          <a
            className="-mt-3 inline-flex min-h-10 items-center rounded-lg text-sm font-semibold text-[var(--cm-accent)] underline-offset-4 hover:underline"
            href="/resend-verification"
          >
            {tx("Resend verification email", "Gửi lại email xác minh")}
          </a>
        ) : null}

        <Button className="w-full" disabled={isSubmitting || signoutState === "checking"} size="lg" type="submit">
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
          ) : null}
          {isSubmitting
            ? tx("Verifying account...", "Đang xác minh tài khoản...")
            : tx("Sign in", "Đăng nhập")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--cm-muted)]">
        {tx("New to CareerMatch?", "Chưa có tài khoản CareerMatch?")}{" "}
        <a
          className="font-semibold text-[var(--cm-accent)] underline underline-offset-4 hover:opacity-80"
          href={`/register${requestedWorkspace === "EMPLOYER" ? "?role=EMPLOYER" : ""}`}
        >
          {tx("Create an account", "Tạo tài khoản mới")}
        </a>
      </p>
      {requestedWorkspace === "STUDENT" ? (
        <p className="mt-4 text-center text-sm">
          <a className="font-semibold text-[var(--cm-accent)] underline" href="/student?auth=login">
            {tx("Open Student sign-in", "Mở trang đăng nhập Sinh viên")}
          </a>
        </p>
      ) : null}
      <p className="mt-6 border-t border-slate-200/80 pt-5 text-center text-xs leading-5 text-slate-500">
        {ui("Admin access is assigned by the organization. This page does not provide Admin registration or role selection.")}
      </p>
    </AuthSpatialShell>
  );
}

export { SignInPage };
