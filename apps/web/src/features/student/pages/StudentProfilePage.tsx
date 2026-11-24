import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { ApiError } from "../../../shared/api";
import {
  createMyProfile,
  getMyProfile,
  updateMyProfile,
  type StudentProfile,
} from "../api";
import { studentError } from "../studentErrors";
const empty = {
  fullName: "",
  headline: "",
  location: "",
  biography: "",
  careerGoal: "",
};
type Fields = typeof empty;
const fields = [
  ["fullName", "Full name", 120],
  ["headline", "Headline", 160],
  ["location", "Location", 160],
  ["biography", "About you", 5000],
  ["careerGoal", "Career goal", 2000],
] as const;
function values(profile: StudentProfile): Fields {
  return Object.fromEntries(
    fields.map(([key]) => [key, profile[key] ?? ""]),
  ) as Fields;
}
export function StudentProfilePage() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    setMessage("");
    setReady(false);
    void getMyProfile()
      .then((result) => {
        if (current) {
          setProfile(result);
          setForm(values(result));
          setReady(true);
        }
      })
      .catch((error) => {
        if (!current) return;
        if (error instanceof ApiError && error.status === 404) {
          setProfile(null);
          setForm(empty);
          setReady(true);
        } else setError(studentError(error));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !ready) return;
    if (!form.fullName.trim()) {
      setError("Enter your full name.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const data = { ...form, fullName: form.fullName.trim() };
    try {
      const result = profile
        ? await updateMyProfile({ ...data, expectedVersion: profile.version })
        : await createMyProfile(data);
      setProfile(result);
      setForm(values(result));
      setMessage("Profile saved.");
    } catch (error) {
      setError(studentError(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Card padding="lg">
      <h2 className="text-2xl font-semibold">My profile</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Introduce yourself to employers. CV analysis suggestions will not
        overwrite this profile.
      </p>
      {loading ? (
        <p role="status" className="mt-6">
          Loading your profile…
        </p>
      ) : (
        <>
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800"
            >
              {error}
            </p>
          )}
          {ready && (
            <form className="mt-6 space-y-5" onSubmit={(e) => void save(e)}>
              {fields.map(([key, label, max]) => (
                <div key={key}>
                  <label
                    className="mb-2 block font-semibold"
                    htmlFor={`profile-${key}`}
                  >
                    {label}
                  </label>
                  {key === "biography" || key === "careerGoal" ? (
                    <textarea
                      className="field min-h-28"
                      id={`profile-${key}`}
                      value={form[key]}
                      maxLength={max}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                      disabled={busy}
                    />
                  ) : (
                    <input
                      className="field"
                      id={`profile-${key}`}
                      autoComplete={
                        key === "fullName"
                          ? "name"
                          : key === "location"
                            ? "address-level2"
                            : undefined
                      }
                      value={form[key]}
                      maxLength={max}
                      required={key === "fullName"}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                      disabled={busy}
                    />
                  )}
                </div>
              ))}
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? "Saving…" : "Save profile"}
              </Button>
            </form>
          )}
          {message && (
            <p role="status" className="mt-4 font-semibold text-emerald-800">
              {message}
            </p>
          )}
          <Button
            variant="secondary"
            className="mt-5"
            disabled={busy}
            onClick={() => {
              if (
                JSON.stringify(form) !==
                  JSON.stringify(profile ? values(profile) : empty) &&
                !window.confirm(
                  "Discard your unsaved edits and reload the saved profile?",
                )
              )
                return;
              setAttempt((x) => x + 1);
            }}
          >
            Reload saved profile
          </Button>
          {!!profile?.skills.length && (
            <section className="mt-8 border-t border-slate-200 pt-6">
              <h3 className="font-semibold">Confirmed skills</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <li
                    className="rounded-full bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
                    key={skill.skillId}
                  >
                    {skill.name}
                    {skill.level ? ` · Level ${skill.level}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Card>
  );
}
