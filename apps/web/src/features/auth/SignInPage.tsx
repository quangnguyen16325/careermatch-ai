import { useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, LoaderCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { AuthApiError, mapAuthApiError } from "./authApi";
import type { LoginRequest } from "./authTypes";
import type { AuthValidationErrors } from "./authValidation";
import { validateLoginRequest } from "./authValidation";
import { completeSignIn, requestedSignInWorkspace } from "./signInFlow";

function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [formError, setFormError] = useState("");
  const [showVerificationLink, setShowVerificationLink] = useState(false);
  const requestedWorkspace = requestedSignInWorkspace(window.location.search);
  const logoutWasUnconfirmed = new URLSearchParams(window.location.search).get("signout") === "unconfirmed";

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
        setFormError("This account does not have access to the requested workspace.");
      } else if (result.status === "unauthenticated") {
        setFormError("Sign-in could not be verified. Please try again.");
      } else {
        setFormError("We could not verify your account right now. Check your connection and try again.");
      }
    } catch (error) {
      const mapped = mapAuthApiError(error);
      setShowVerificationLink(error instanceof AuthApiError && error.code === "EMAIL_NOT_VERIFIED");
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
        <a className="mx-auto mb-6 flex w-fit items-center gap-2 text-sm font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300" href="/">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-400 text-slate-950"><LockKeyhole aria-hidden="true" size={18} /></span>
          CareerMatch AI
        </a>
        <Card className="border-white/70 shadow-2xl shadow-black/20" padding="lg">
          <div className="mb-7">
            <p className="text-sm font-semibold text-emerald-800">Student, Employer and Admin workspaces</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Sign in to your account</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Your account role is verified securely before opening a workspace.</p>
          </div>

          {logoutWasUnconfirmed ? (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950" role="status">
              The server could not confirm sign out because the connection failed. The local access token was cleared; check your connection before continuing.
            </div>
          ) : null}

          <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="sign-in-email">Email address</label>
              <input
                autoComplete="username"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
                id="sign-in-email"
                type="email"
                name="email"
                value={email}
                onChange={(event) => updateEmail(event.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "sign-in-email-error" : undefined}
                required
              />
              {fieldErrors.email ? <p className="mt-2 text-sm font-medium text-rose-700" id="sign-in-email-error">{fieldErrors.email}</p> : null}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label className="text-sm font-semibold text-slate-800" htmlFor="sign-in-password">Password</label>
                <a className="rounded text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href="/forgot-password.html">Forgot password?</a>
              </div>
              <div className="relative">
                <input
                  autoComplete="current-password"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 pr-14 text-base outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
                  id="sign-in-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={password}
                  onChange={(event) => updatePassword(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "sign-in-password-error" : undefined}
                  required
                />
                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-1 right-1 inline-grid min-h-10 min-w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
              {fieldErrors.password ? <p className="mt-2 text-sm font-medium text-rose-700" id="sign-in-password-error">{fieldErrors.password}</p> : null}
            </div>

            {formError ? <div aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800" role="alert">{formError}</div> : null}
            {showVerificationLink ? <a className="-mt-3 inline-flex min-h-10 items-center rounded-lg text-sm font-semibold text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href="/resend-verification.html">Resend verification email</a> : null}

            <Button className="w-full" disabled={isSubmitting} size="lg" type="submit">
              {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" size={18} /> : null}
              {isSubmitting ? "Verifying account..." : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">New to CareerMatch? <a className="font-semibold text-emerald-900 underline" href={`/register.html${requestedWorkspace === "EMPLOYER" ? "?role=EMPLOYER" : ""}`}>Create an account</a></p>
          <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs leading-5 text-slate-500">Admin access is assigned by the organization. This page does not provide Admin registration or role selection.</p>
        </Card>
        <p className="mt-5 text-center text-xs text-slate-400">Protected workspace access is also enforced by the backend APIs.</p>
      </div>
    </main>
  );
}

export { SignInPage };
