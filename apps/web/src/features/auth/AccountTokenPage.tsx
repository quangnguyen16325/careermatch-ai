import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { mapAuthApiError, resetPassword, verifyEmail } from "./authApi";
import { clearWorkspaceSession } from "./workspaceSession";
import type { AuthValidationErrors } from "./authValidation";
import { validateAccountToken, validateResetPasswordRequest } from "./authValidation";

type AccountTokenMode = "verify-email" | "reset-password";
type AccountTokenPageProps = { mode: AccountTokenMode; token: string | null };
type PageState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

function AccountTokenPage({ mode, token }: AccountTokenPageProps) {
  const isVerification = mode === "verify-email";
  const tokenError = token ? validateAccountToken(token) : "This link is missing its token. Request a new link and try again.";
  const [pageState, setPageState] = useState<PageState>(
    tokenError ? { status: "error", message: tokenError } : isVerification ? { status: "loading" } : { status: "ready" },
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
        if (isCurrent) setPageState({ status: "success", message: "Your email has been verified. Sign in to continue." });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setPageState({ status: "error", message: mapAuthApiError(error).message });
      });
    return () => { isCurrent = false; };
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
      setPageState({ status: "success", message: "Your password has been reset. Sign in with your new password." });
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setPageState({ status: "error", message: mapped.retryAfterSeconds
        ? `${mapped.message} Try again in ${mapped.retryAfterSeconds} seconds.`
        : mapped.message });
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  const title = isVerification ? "Verify your email" : "Choose a new password";
  const isSuccess = pageState.status === "success";
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-4 py-10 text-slate-950 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.2),transparent_55%)]" />
      <div className="relative w-full max-w-md">
        <a className="mx-auto mb-6 flex w-fit items-center gap-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300" href="/">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-400 text-slate-950"><ShieldCheck aria-hidden="true" size={18} /></span>
          CareerMatch AI
        </a>
        <Card className="shadow-2xl shadow-black/20" padding="lg">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {pageState.status === "loading" ? (
            <div aria-live="polite" className="mt-6 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700" role="status">
              <LoaderCircle aria-hidden="true" className="animate-spin text-emerald-800" size={20} />
              {isVerification ? "Verifying your single-use link..." : "Updating your password..."}
            </div>
          ) : null}
          {pageState.status === "error" ? (
            <div aria-live="assertive" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800" role="alert">{pageState.message}</div>
          ) : null}
          {pageState.status === "success" ? (
            <div aria-live="polite" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-950" role="status">
              <span className="mb-2 flex items-center gap-2 font-semibold"><MailCheck aria-hidden="true" size={18} /> Complete</span>
              {pageState.message}
            </div>
          ) : null}

          {!isVerification && pageState.status !== "success" && !tokenError ? (
            <form className="mt-6 space-y-5" onSubmit={(event) => void handleReset(event)} noValidate>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="new-password">New password</label>
                <input
                  autoComplete="new-password"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => { setNewPassword(event.target.value); setFieldErrors({}); setPageState({ status: "ready" }); }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "new-password-error" : undefined}
                  required
                />
                <p className="mt-2 text-xs text-slate-500">Use 12 to 128 characters.</p>
                {fieldErrors.password ? <p className="mt-2 text-sm font-medium text-rose-700" id="new-password-error">{fieldErrors.password}</p> : null}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="confirm-password">Confirm new password</label>
                <input
                  autoComplete="new-password"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => { setConfirmPassword(event.target.value); setConfirmError(""); setPageState({ status: "ready" }); }}
                  aria-invalid={Boolean(confirmError)}
                  aria-describedby={confirmError ? "confirm-password-error" : undefined}
                  required
                />
                {confirmError ? <p className="mt-2 text-sm font-medium text-rose-700" id="confirm-password-error">{confirmError}</p> : null}
              </div>
              <Button className="w-full" disabled={isSubmitting} size="lg" type="submit">
                {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" size={18} /> : null}
                {isSubmitting ? "Saving password..." : "Reset password"}
              </Button>
            </form>
          ) : null}

          {isSuccess || isVerification || tokenError ? (
            <a className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href="/sign-in.html">
              <ArrowLeft aria-hidden="true" size={16} /> Go to sign in
            </a>
          ) : null}
          {!isVerification && !isSuccess && tokenError ? <a className="mt-4 block text-sm font-semibold text-emerald-900 underline-offset-4 hover:underline" href="/forgot-password.html">Request a new reset link</a> : null}
          {pageState.status === "error" && isVerification ? <a className="mt-4 block text-sm font-semibold text-emerald-900 underline-offset-4 hover:underline" href="/resend-verification.html">Request a new verification link</a> : null}
        </Card>
      </div>
    </main>
  );
}

export { AccountTokenPage };
