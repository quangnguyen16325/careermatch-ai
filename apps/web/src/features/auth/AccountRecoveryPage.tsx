import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { forgotPassword, mapAuthApiError, resendVerification } from "./authApi";
import type { RecoveryEmailRequest } from "./authTypes";
import type { AuthValidationErrors } from "./authValidation";
import { validateRecoveryEmailRequest } from "./authValidation";

type RecoveryMode = "forgot-password" | "resend-verification";
type AccountRecoveryPageProps = { mode: RecoveryMode };

function AccountRecoveryPage({ mode }: AccountRecoveryPageProps) {
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [formError, setFormError] = useState("");
  const [acknowledgement, setAcknowledgement] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const isForgotPassword = mode === "forgot-password";
  const title = isForgotPassword ? "Reset your password" : "Verify your email";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    const input: RecoveryEmailRequest = { email };
    const errors = validateRecoveryEmailRequest(input);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setFormError("");
      setAcknowledgement("");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError("");
    setAcknowledgement("");
    try {
      const response = isForgotPassword ? await forgotPassword(input) : await resendVerification(input);
      setAcknowledgement(response.message);
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setFormError(mapped.retryAfterSeconds
        ? `${mapped.message} Try again in ${mapped.retryAfterSeconds} seconds.`
        : mapped.message);
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-4 py-10 text-slate-950 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.2),transparent_55%)]" />
      <div className="relative w-full max-w-md">
        <a className="mx-auto mb-6 flex w-fit items-center gap-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300" href="/">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-400 text-slate-950"><MailCheck aria-hidden="true" size={18} /></span>
          CareerMatch AI
        </a>
        <Card className="shadow-2xl shadow-black/20" padding="lg">
          <a className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href="/sign-in.html">
            <ArrowLeft aria-hidden="true" size={16} /> Back to sign in
          </a>
          <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {isForgotPassword
              ? "Enter your account email. If it is eligible, we will send a single-use password reset link."
              : "Enter your account email. If it is eligible, we will send a verification link."}
          </p>

          <form className="mt-7 space-y-5" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="recovery-email">Email address</label>
              <input
                autoComplete="email"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
                id="recovery-email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFieldErrors({});
                  setFormError("");
                  setAcknowledgement("");
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "recovery-email-error" : undefined}
                required
              />
              {fieldErrors.email ? <p className="mt-2 text-sm font-medium text-rose-700" id="recovery-email-error">{fieldErrors.email}</p> : null}
            </div>

            {formError ? <div aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800" role="alert">{formError}</div> : null}
            {acknowledgement ? <div aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950" role="status">{acknowledgement} This confirms acceptance of the request, not email delivery.</div> : null}

            <Button className="w-full" disabled={isSubmitting} size="lg" type="submit">
              {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" size={18} /> : null}
              {isSubmitting ? "Sending request..." : isForgotPassword ? "Send reset link" : "Send verification link"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {isForgotPassword ? "Need to verify your account? " : "Forgot your password? "}
            <a className="font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href={isForgotPassword ? "/resend-verification.html" : "/forgot-password.html"}>
              {isForgotPassword ? "Resend verification" : "Reset password"}
            </a>
          </p>
          {isSubmitting && <p className="sr-only" role="status">Request in progress</p>}
        </Card>
      </div>
    </main>
  );
}

export { AccountRecoveryPage };
