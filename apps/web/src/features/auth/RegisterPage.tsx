import { BrandLogo } from "../../components/brand/BrandLogo";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import {
  mapAuthApiError,
  register,
  resendVerification,
  type RegisterRequest,
} from "./authApi";
import { validateEmail, validatePassword } from "./authValidation";

export function RegisterPage() {
  const [role, setRole] = useState<RegisterRequest["role"]>(
    new URLSearchParams(location.search).get("role") === "EMPLOYER"
      ? "EMPLOYER"
      : "STUDENT",
  );
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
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
    <main className="grid min-h-screen place-items-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-lg">
        <a
          href="/"
          className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white"
        >
          <ArrowLeft aria-hidden="true" size={17} />
          <BrandLogo inverse />
        </a>
        <Card padding="lg">
          <h1 className="text-3xl font-semibold text-slate-950">
            {created ? "Verify your email" : "Create your account"}
          </h1>
          {created ? (
            <div className="mt-6 space-y-5 text-slate-700">
              <MailCheck
                aria-hidden="true"
                className="text-emerald-700"
                size={36}
              />
              <p role="status">
                Your account is ready for verification. Check your inbox for the
                verification link, then sign in.
              </p>
              <a
                className="inline-flex min-h-11 items-center font-semibold text-emerald-900 underline"
                href="/resend-verification.html"
              >
                Resend verification email
              </a>
              <a
                className="flex min-h-11 items-center font-semibold text-emerald-900 underline"
                href={`/sign-in.html?workspace=${role}`}
              >
                Continue to sign in
              </a>
            </div>
          ) : (
            <form
              onSubmit={(e) => void submit(e)}
              className="mt-6 space-y-5"
              noValidate
            >
              <fieldset>
                <legend className="mb-2 font-semibold text-slate-800">
                  I am joining as
                </legend>
                <div className="flex flex-wrap gap-3">
                  {(["STUDENT", "EMPLOYER"] as const).map((value) => (
                    <label
                      key={value}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-4 ${role === value ? "border-emerald-700 bg-emerald-50" : "border-slate-300"}`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={value}
                        checked={role === value}
                        onChange={() => setRole(value)}
                      />
                      {value === "STUDENT" ? "Student" : "Employer"}
                    </label>
                  ))}
                </div>
              </fieldset>
              {(
                [
                  ["fullName", "Full name", "text", "name", 120],
                  ["email", "Email address", "email", "email", 254],
                  ["password", "Password", "password", "new-password", 128],
                ] as const
              ).map(([key, label, type, autoComplete, maxLength]) => (
                <div key={key}>
                  <label
                    htmlFor={`register-${key}`}
                    className="mb-2 block font-semibold text-slate-800"
                  >
                    {label}
                  </label>
                  <input
                    id={`register-${key}`}
                    className="field"
                    type={type}
                    autoComplete={autoComplete}
                    maxLength={maxLength}
                    value={form[key]}
                    required
                    aria-invalid={!!errors[key]}
                    aria-describedby={
                      errors[key]
                        ? `register-${key}-error`
                        : key === "password"
                          ? "password-help"
                          : undefined
                    }
                    onChange={(e) => {
                      setForm({ ...form, [key]: e.target.value });
                      setErrors({ ...errors, [key]: "" });
                    }}
                  />
                  {errors[key] && (
                    <p
                      id={`register-${key}-error`}
                      className="mt-2 text-sm text-rose-700"
                    >
                      {errors[key]}
                    </p>
                  )}
                </div>
              ))}
              <p id="password-help" className="text-sm text-slate-600">
                Use 12–128 characters. You must verify your email before signing
                in.
              </p>
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={busy}
              >
                {busy ? "Creating account…" : "Create account"}
              </Button>
              <p className="text-sm text-slate-600">
                Already registered?{" "}
                <a
                  className="font-semibold text-emerald-900 underline"
                  href={`/sign-in.html?workspace=${role}`}
                >
                  Sign in
                </a>
              </p>
            </form>
          )}
          {message && (
            <p
              role="alert"
              className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              {message}
            </p>
          )}
        </Card>
      </div>
    </main>
  );
}
