import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { AuthSpatialShell } from "./AuthSpatialShell";
import { forgotPassword, mapAuthApiError, resendVerification } from "./authApi";
import type { RecoveryEmailRequest } from "./authTypes";
import type { AuthValidationErrors } from "./authValidation";
import { validateRecoveryEmailRequest } from "./authValidation";

type RecoveryMode = "forgot-password" | "resend-verification";
type AccountRecoveryPageProps = { mode: RecoveryMode };

function AccountRecoveryPage({ mode }: AccountRecoveryPageProps) {
  const ui = useUiCopy();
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
      const response = isForgotPassword
        ? await forgotPassword(input)
        : await resendVerification(input);
      setAcknowledgement(response.message);
    } catch (error) {
      const mapped = mapAuthApiError(error);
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
    <AuthSpatialShell variant="recovery">
      <a
        className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-[#5c6672] hover:text-[#007c5a]"
        href="/sign-in"
      >
        <ArrowLeft aria-hidden="true" size={16} /> {ui("Back to sign in")}
      </a>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#17212c] sm:text-3xl">
        {ui(title)}
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#5c6672]">
        {isForgotPassword
          ? ui("Enter your account email. If it is eligible, we will send a single-use password reset link.")
          : ui("Enter your account email. If it is eligible, we will send a verification link.")}
      </p>

      <form
        className="mt-7 space-y-5"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div>
          <label
            className="mb-2 block text-sm font-semibold text-slate-800"
            htmlFor="recovery-email"
          >
            {ui("Email address")}
          </label>
          <input
            autoComplete="email"
            spellCheck={false}
            enterKeyHint="done"
            className="field"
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
            aria-describedby={
              fieldErrors.email ? "recovery-email-error" : undefined
            }
            required
          />
          {fieldErrors.email ? (
            <p
              className="mt-2 text-sm font-medium text-rose-700"
              id="recovery-email-error"
            >
              {ui(fieldErrors.email)}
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
        {acknowledgement ? (
          <div
            aria-live="polite"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950"
            role="status"
          >
            {ui(acknowledgement)} {ui("This confirms acceptance of the request, not email delivery.")}
          </div>
        ) : null}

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
          {isSubmitting
            ? ui("Sending request...")
            : isForgotPassword
              ? ui("Send reset link")
              : ui("Send verification link")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#5c6672]">
        {isForgotPassword
          ? ui("Need to verify your account? ")
          : ui("Forgot your password? ")}
        <a
          className="font-semibold text-[#006b4e] underline-offset-4 hover:underline"
          href={
            isForgotPassword ? "/resend-verification" : "/forgot-password"
          }
        >
          {isForgotPassword ? ui("Resend verification") : ui("Reset password")}
        </a>
      </p>
      {isSubmitting && (
        <p className="sr-only" role="status">
          {ui("Request in progress")}
        </p>
      )}
    </AuthSpatialShell>
  );
}

export { AccountRecoveryPage };
