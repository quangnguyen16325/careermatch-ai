import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, CircleAlert, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { ApiError } from "../../../shared/api";
import { StudentProfileSummary } from "../components/StudentProfileSummary";
import { StudentSkillEditor } from "../components/StudentSkillEditor";
import {
  createMyProfile,
  getMyProfile,
  updateMyProfile,
  type StudentProfile,
} from "../api";
import { studentError } from "../studentErrors";
import "../student-profile.css";
import { reconcileProfileRefresh } from "../skills/profileRefresh";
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
  const [formBase, setFormBase] = useState<StudentProfile | null>(null);
  const [needsProfileReview, setNeedsProfileReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const profileDirty = JSON.stringify(form) !== JSON.stringify(formBase ? values(formBase) : empty);
  const currentDraft = useRef({ form, formBase, profile });
  currentDraft.current = { form, formBase, profile };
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
          setFormBase(result);
          setNeedsProfileReview(false);
          setForm(values(result));
          setReady(true);
        }
      })
      .catch((error) => {
        if (!current) return;
        if (error instanceof ApiError && error.status === 404) {
          setProfile(null);
          setFormBase(null);
          setNeedsProfileReview(false);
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
    if (lock.current || !ready || needsProfileReview) return;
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
        ? await updateMyProfile({ ...data, expectedVersion: formBase!.version })
        : await createMyProfile(data);
      setProfile(result);
      setFormBase(result);
      setNeedsProfileReview(false);
      setForm(values(result));
      setMessage("Profile saved.");
    } catch (error) {
      setError(studentError(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function onSkillProfileChange(latest: StudentProfile) {
    const current = currentDraft.current;
    if (current.profile && latest.version < current.profile.version) return;
    setProfile(latest);
    if (!current.formBase) return;
    const dirtyNow = JSON.stringify(current.form) !== JSON.stringify(values(current.formBase));
    const decision = reconcileProfileRefresh(current.formBase, dirtyNow, latest);
    if (decision.syncForm) setForm(values(latest));
    if (decision.advanceVersion) setFormBase(latest);
    if (decision.needsReview) {
      setNeedsProfileReview(true);
      setError("Profile details changed elsewhere. Your draft is preserved. Review it before using Reset changes to load the latest saved details.");
    }
  }
  function resetProfileDraft() {
    setForm(profile ? values(profile) : empty);
    setFormBase(profile);
    setNeedsProfileReview(false);
    setError("");
  }

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="cm-profile-page">
      <header className="cm-page-heading">
        <div>
          <p className="cm-eyebrow">Your career workspace <span aria-hidden="true">/</span> Profile</p>
          <h1>My profile</h1>
          <p>Bring your experience, goals and strengths together in one place.</p>
        </div>
        {profile && <span className="cm-profile-status"><span /> Profile saved</span>}
      </header>
      {loading ? (
        <Card padding="lg" className="cm-loading-card"><LoaderCircle className="cm-spin" size={20} aria-hidden="true" /><p role="status">Loading your profile…</p></Card>
      ) : ready ? (
        <>
          <StudentProfileSummary
            profile={profile}
            onEditProfile={() => scrollTo("student-profile-form")}
            onEditSkills={() => scrollTo("student-skill-editor")}
          />
          <div className="cm-profile-workspace">
          <Card id="student-profile-form" padding="lg" className="cm-profile-form-card">
            <div className="cm-section-heading">
              <span className="cm-section-heading__icon"><Sparkles size={18} aria-hidden="true" /></span>
              <div><p className="cm-eyebrow">The essentials</p><h2>Profile details</h2><p>Tell employers what you’re working toward.</p></div>
              {profileDirty && <span className="cm-unsaved-badge"><span aria-hidden="true" /> Unsaved changes</span>}
            </div>
            <p className="cm-form-intro">CV analysis suggestions stay separate and won’t overwrite the information you save here.</p>
            {error && <p role="alert" className="cm-form-alert"><CircleAlert size={17} aria-hidden="true" />{error}</p>}
            <form className="cm-profile-form" onSubmit={(e) => void save(e)}>
              {fields.map(([key, label, max]) => (
                <div className={`cm-profile-field cm-profile-field--${key}`} key={key}>
                  <label
                    className="cm-field-label"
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
                      placeholder={key === "biography" ? "A few lines about your background, interests and strengths…" : "What kind of opportunity are you working toward?"}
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
                      placeholder={key === "fullName" ? "Your full name" : key === "headline" ? "e.g. Computer science student · Frontend developer" : key === "location" ? "City, country" : ""}
                    />
                  )}
                </div>
              ))}
              <div className="cm-profile-form-actions">
              <Button type="submit" size="lg" aria-label="Save profile" disabled={busy || !profileDirty || needsProfileReview}>
                {busy ? <><LoaderCircle className="cm-spin" size={17} aria-hidden="true" /> Saving…</> : <>{profile ? "Save changes" : "Create profile"} <ArrowRight size={17} aria-hidden="true" /></>}
              </Button>
              <Button variant="secondary" disabled={busy || !profileDirty} onClick={resetProfileDraft}>Reset changes</Button>
              <Button className="cm-reload-profile" variant="ghost" disabled={busy || profileDirty} onClick={() => setAttempt((current) => current + 1)}><RotateCcw size={15} aria-hidden="true" /> Reload saved profile</Button>
              {message && <p role="status" className="cm-save-notice"><Check size={16} aria-hidden="true" />{message}</p>}
              </div>
            </form>
          </Card>
          {profile ? (
            <StudentSkillEditor profile={profile} onProfileChange={onSkillProfileChange} />
          ) : (
            <Card id="student-skill-editor" padding="lg" className="cm-skill-locked">
              <span className="cm-section-heading__icon"><CircleAlert size={18} aria-hidden="true" /></span>
              <h2>Skills &amp; expertise</h2>
              <p>Create your profile first. Your saved profile version keeps skill updates in sync.</p>
              <Button size="sm" variant="secondary" onClick={() => scrollTo("student-profile-form")}>Complete profile <ArrowRight size={15} aria-hidden="true" /></Button>
            </Card>
          )}
          </div>
        </>
      ) : (
        <Card padding="lg" className="cm-load-error">
          <span className="cm-load-error__icon"><CircleAlert size={21} aria-hidden="true" /></span>
          <h2>We couldn’t load your profile</h2>
          <p role="alert">{error || "Please try again. Your saved information has not been changed."}</p>
          <Button className="mt-5" variant="secondary" onClick={() => setAttempt((current) => current + 1)}>
            <RotateCcw size={16} aria-hidden="true" /> Try again
          </Button>
        </Card>
      )}
    </div>
  );
}
