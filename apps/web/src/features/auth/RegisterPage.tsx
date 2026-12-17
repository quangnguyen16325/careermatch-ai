import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { AuthSpatialShell } from "./AuthSpatialShell";
import {
  mapAuthApiError,
  register,
  resendVerification,
  type RegisterRequest,
} from "./authApi";
import { validateEmail, validatePassword } from "./authValidation";

export function RegisterPage() {
  const ui = useUiCopy();
  const [role, setRole] = useState<RegisterRequest["role"]>(
    new URLSearchParams(location.search).get("role") === "EMPLOYER"
      ? "EMPLOYER"
      : "STUDENT",
  );
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    const next: Record<string, string> = {};
    if (!form.fullName.trim() || form.fullName.trim().length > 120)
      next.fullName = "Enter your name (1–120 characters).";
    const emailError = validateEmail(form.email),
      passwordError = validatePassword(form.password);
    if (emailError) next.email = emailError;
    if (passwordError) next.password = passwordError;
    setErrors(next);
    if (Object.keys(next).length) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      await register({ ...form, role });
      setCreated(true);
      setForm((current) => ({ ...current, password: "" }));
      try {
        await resendVerification({ email: form.email });
      } catch {
        setMessage(
          "Your account was created, but we could not request a verification email. Use Resend verification below.",
        );
      }
    } catch (error) {
      setMessage(mapAuthApiError(error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthSpatialShell
      variant="register"
      footnote="Your email must be verified before signing in to your workspace."
    >
      <p className="text-sm font-semibold text-[#007c5a]">
        {created ? ui("Almost ready") : ui("CareerMatch AI onboarding")}
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17212c] sm:text-3xl">
        {created ? ui("Verify your email") : ui("Create your account")}
      </h1>
      {!created ? (
        <p className="mt-2 text-sm leading-6 text-[#5c6672]">
          {ui("Choose your workspace role and set up your account in under a minute.")}
        </p>
      ) : null}

      {created ? (
        <div className="mt-6 space-y-5 text-slate-700">
          <span className="inline-grid size-14 place-items-center rounded-2xl border border-[#cde5da] bg-gradient-to-br from-[#eef9f3] to-[#d4ede1] text-[#007c5a] shadow-sm">
            <MailCheck aria-hidden="true" size={28} />
          </span>
          <p role="status" className="text-sm leading-6 text-[#31424f]">
            {ui("Your account is ready for verification. Check your inbox for the verification link, then sign in.")}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              className="cm-btn-primary inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition"
              href={`/sign-in?workspace=${role}`}
            >
              {ui("Continue to sign in")}
            </a>
            <a
              className="inline-flex min-h-11 items-center text-sm font-semibold text-[#006b4e] underline underline-offset-4"
              href="/resend-verification"
            >
              {ui("Resend verification email")}
            </a>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void submit(e)}
          className="mt-6 space-y-5"
          noValidate
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-800">
              {ui("I am joining as")}
            </legend>
            <div className="auth-role-grid">
              {(["STUDENT", "EMPLOYER"] as const).map((value) => (
                <label
                  key={value}
                  className={`auth-role-tile ${role === value ? "is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={role === value}
                    onChange={() => setRole(value)}
                  />
                  {value === "STUDENT" ? ui("Student") : ui("Employer")}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="register-fullName"
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              {ui("Full name")}
            </label>
            <input
              id="register-fullName"
              name="fullName"
              className="field"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              maxLength={120}
              value={form.fullName}
              required
              aria-invalid={!!errors.fullName}
              aria-describedby={
                errors.fullName ? "register-fullName-error" : undefined
              }
              onChange={(e) => {
                setForm({ ...form, fullName: e.target.value });
                setErrors({ ...errors, fullName: "" });
              }}
            />
            {errors.fullName && (
              <p
                id="register-fullName-error"
                className="mt-2 text-sm font-medium text-rose-700"
              >
                {ui(errors.fullName)}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              {ui("Email address")}
            </label>
            <input
              id="register-email"
              name="email"
              className="field"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              maxLength={254}
              value={form.email}
              required
              aria-invalid={!!errors.email}
              aria-describedby={
                errors.email ? "register-email-error" : undefined
              }
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                setErrors({ ...errors, email: "" });
              }}
            />
            {errors.email && (
              <p
                id="register-email-error"
                className="mt-2 text-sm font-medium text-rose-700"
              >
                {ui(errors.email)}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              {ui("Password")}
            </label>
            <div className="relative">
              <input
                id="register-password"
                name="password"
                className="field pr-14"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                enterKeyHint="done"
                maxLength={128}
                value={form.password}
                required
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "register-password-error" : "password-help"
                }
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  setErrors({ ...errors, password: "" });
                }}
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
            {errors.password && (
              <p
                id="register-password-error"
                className="mt-2 text-sm font-medium text-rose-700"
              >
                {ui(errors.password)}
              </p>
            )}
            <p id="password-help" className="mt-2 text-xs text-[#5c6672]">
              {ui("Use 12–128 characters. You must verify your email before signing in.")}
            </p>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin"
                size={18}
              />
            ) : null}
            {busy ? ui("Creating account…") : ui("Create account")}
          </Button>

          <p className="text-center text-sm text-[#5c6672]">
            {ui("Already registered?")}{" "}
            <a
              className="font-semibold text-[#006b4e] underline underline-offset-4 hover:text-[#004f39]"
              href={`/sign-in?workspace=${role}`}
            >
              {ui("Sign in")}
            </a>
          </p>
        </form>
      )}
      {message && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          {ui(message)}
        </p>
      )}
    </AuthSpatialShell>
  );
}
