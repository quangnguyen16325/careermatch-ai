import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { AuthSpatialShell } from "./AuthSpatialShell";
import { mapAuthApiError, resetPassword, verifyEmail } from "./authApi";
import { clearWorkspaceSession } from "./workspaceSession";
import type { AuthValidationErrors } from "./authValidation";
import {
  validateAccountToken,
  validateResetPasswordRequest,
} from "./authValidation";

type AccountTokenMode = "verify-email" | "reset-password";
type AccountTokenPageProps = { mode: AccountTokenMode; token: string | null };
type PageState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

function AccountTokenPage({ mode, token }: AccountTokenPageProps) {
  const ui = useUiCopy();
  const isVerification = mode === "verify-email";
  const tokenError = token
    ? validateAccountToken(token)
    : "This link is missing its token. Request a new link and try again.";
  const [pageState, setPageState] = useState<PageState>(
    tokenError
      ? { status: "error", message: tokenError }
      : isVerification
        ? { status: "loading" }
        : { status: "ready" },
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [confirmError, setConfirmError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const verificationRequest = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!isVerification || !token || tokenError) return;
    verificationRequest.current ??= verifyEmail({ token });
    let isCurrent = true;
    void verificationRequest.current
      .then(() => {
        if (isCurrent)
          setPageState({
            status: "success",
            message: "Your email has been verified. Sign in to continue.",
          });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setPageState({
          status: "error",
          message: mapAuthApiError(error).message,
        });
      });
    return () => {
      isCurrent = false;
    };
  }, [isVerification, token, tokenError]);

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || isVerification || !token || tokenError) return;

    const errors = validateResetPasswordRequest({ token, newPassword });
    const passwordsMismatch = newPassword !== confirmPassword;
    if (Object.keys(errors).length || passwordsMismatch) {
      setFieldErrors(errors);
      setConfirmError(passwordsMismatch ? "The passwords do not match." : "");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setConfirmError("");
    setPageState({ status: "loading" });
    try {
      await resetPassword({ token, newPassword });
      clearWorkspaceSession();
      setPageState({
        status: "success",
        message:
          "Your password has been reset. Sign in with your new password.",
      });
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setPageState({
        status: "error",
        message: mapped.retryAfterSeconds
          ? `${mapped.message} Try again in ${mapped.retryAfterSeconds} seconds.`
          : mapped.message,
      });
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  const title = isVerification ? "Verify your email" : "Choose a new password";
  const isSuccess = pageState.status === "success";

  return (
    <AuthSpatialShell variant="recovery">
      <p className="text-sm font-semibold text-[#007c5a]">
        {isVerification ? ui("Email verification") : ui("Password update")}
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17212c] sm:text-3xl">
        {ui(title)}
      </h1>

      {pageState.status === "loading" ? (
        <div
          aria-live="polite"
          className="mt-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700"
          role="status"
        >
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin text-[#007c5a]"
            size={20}
          />
          {isVerification
            ? ui("Verifying your single-use link...")
            : ui("Updating your password...")}
        </div>
      ) : null}
      {pageState.status === "error" ? (
        <div
          aria-live="assertive"
          className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
          role="alert"
        >
          {ui(pageState.message)}
        </div>
      ) : null}
      {pageState.status === "success" ? (
        <div
          aria-live="polite"
          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-950"
          role="status"
        >
          <span className="mb-2 flex items-center gap-2 font-semibold text-[#006b4e]">
            <MailCheck aria-hidden="true" size={18} /> {ui("Complete")}
          </span>
          {ui(pageState.message)}
        </div>
      ) : null}

      {!isVerification && pageState.status !== "success" && !tokenError ? (
        <form
          className="mt-6 space-y-5"
          onSubmit={(event) => void handleReset(event)}
          noValidate
        >
          <div>
            <label
              className="mb-2 block text-sm font-semibold text-slate-800"
              htmlFor="new-password"
            >
              {ui("New password")}
            </label>
            <div className="relative">
              <input
                autoComplete="new-password"
                enterKeyHint="next"
                className="field pr-14"
                id="new-password"
                name="newPassword"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setFieldErrors({});
                  setPageState({ status: "ready" });
                }}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? "new-password-error" : undefined
                }
                required
              />
              <button
                aria-label={showPassword ? ui("Hide password") : ui("Show password")}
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
            <p className="mt-2 text-xs text-slate-500">
              {ui("Use 12 to 128 characters.")}
            </p>
            {fieldErrors.password ? (
              <p
                className="mt-2 text-sm font-medium text-rose-700"
                id="new-password-error"
              >
                {ui(fieldErrors.password)}
              </p>
            ) : null}
          </div>
          <div>
            <label
              className="mb-2 block text-sm font-semibold text-slate-800"
              htmlFor="confirm-password"
            >
              {ui("Confirm new password")}
            </label>
            <input
              autoComplete="new-password"
              enterKeyHint="done"
              className="field"
              id="confirm-password"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setConfirmError("");
                setPageState({ status: "ready" });
              }}
              aria-invalid={Boolean(confirmError)}
              aria-describedby={
                confirmError ? "confirm-password-error" : undefined
              }
              required
            />
            {confirmError ? (
              <p
                className="mt-2 text-sm font-medium text-rose-700"
                id="confirm-password-error"
              >
                {ui(confirmError)}
              </p>
            ) : null}
          </div>
          <Button
            className="w-full"
            disabled={isSubmitting}
            size="lg"
            type="submit"
          >
            {isSubmitting ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin"
                size={18}
              />
            ) : null}
            {isSubmitting ? ui("Saving password...") : ui("Reset password")}
          </Button>
        </form>
      ) : null}

      {isSuccess || isVerification || tokenError ? (
        <a
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-[#006b4e] underline-offset-4 hover:underline"
          href="/sign-in"
        >
          <ArrowLeft aria-hidden="true" size={16} /> {ui("Go to sign in")}
        </a>
      ) : null}
      {!isVerification && !isSuccess && tokenError ? (
        <a
          className="mt-4 block text-sm font-semibold text-[#006b4e] underline-offset-4 hover:underline"
          href="/forgot-password"
        >
          {ui("Request a new reset link")}
        </a>
      ) : null}
      {pageState.status === "error" && isVerification ? (
        <a
          className="mt-4 block text-sm font-semibold text-[#006b4e] underline-offset-4 hover:underline"
          href="/resend-verification"
        >
          {ui("Request a new verification link")}
        </a>
      ) : null}
    </AuthSpatialShell>
  );
}

export { AccountTokenPage };
