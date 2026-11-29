import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, CircleAlert, FileText, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { ApiError } from "../../../shared/api";
import { StudentProfileSummary } from "../components/StudentProfileSummary";
import { StudentSkillEditor } from "../components/StudentSkillEditor";
import {
  createMyProfile,
  getMyProfile,
  updateMyProfile,
  type StudentEducation,
  type StudentExperience,
  type StudentProfile,
  type StudentProject,
} from "../api";
import { studentError } from "../studentErrors";
import {
  createEmptyStudentProfileForm,
  toStudentProfileForm,
  toStudentProfilePayload,
  validateStudentProfileForm,
} from "./profileForm";
import "../student-profile.css";
import { reconcileProfileRefresh } from "../skills/profileRefresh";
const fields = [
  ["fullName", "Full name", 120],
  ["headline", "Headline", 160],
  ["location", "Location", 160],
  ["biography", "About you", 5000],
  ["careerGoal", "Career goal", 2000],
] as const;
export function StudentProfilePage({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [form, setForm] = useState(createEmptyStudentProfileForm);
  const [formBase, setFormBase] = useState<StudentProfile | null>(null);
  const [needsProfileReview, setNeedsProfileReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const profileDirty =
    JSON.stringify(form) !==
    JSON.stringify(
      formBase ? toStudentProfileForm(formBase) : createEmptyStudentProfileForm(),
    );
  const currentDraft = useRef({ form, formBase, profile });
  currentDraft.current = { form, formBase, profile };

  function updateEducation(index: number, patch: Partial<StudentEducation>) {
    setForm((current) => ({
      ...current,
      education: current.education.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function updateExperience(index: number, patch: Partial<StudentExperience>) {
    setForm((current) => ({
      ...current,
      experience: current.experience.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function updateProject(index: number, patch: Partial<StudentProject>) {
    setForm((current) => ({
      ...current,
      projects: current.projects.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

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
          setForm(toStudentProfileForm(result));
          setReady(true);
        }
      })
      .catch((error) => {
        if (!current) return;
        if (error instanceof ApiError && error.status === 404) {
          setProfile(null);
          setFormBase(null);
          setNeedsProfileReview(false);
          setForm(createEmptyStudentProfileForm());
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
    const validationError = validateStudentProfileForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const data = toStudentProfilePayload(form);
    try {
      const result = profile
        ? await updateMyProfile({ ...data, expectedVersion: formBase!.version })
        : await createMyProfile(data);
      setProfile(result);
      setFormBase(result);
      setNeedsProfileReview(false);
      setForm(toStudentProfileForm(result));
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
    const dirtyNow =
      JSON.stringify(current.form) !==
      JSON.stringify(toStudentProfileForm(current.formBase));
    const decision = reconcileProfileRefresh(current.formBase, dirtyNow, latest);
    if (decision.syncForm) setForm(toStudentProfileForm(latest));
    if (decision.advanceVersion) setFormBase(latest);
    if (decision.needsReview) {
      setNeedsProfileReview(true);
      setError("Profile details changed elsewhere. Your draft is preserved. Review it before using Reset changes to load the latest saved details.");
    }
  }
  function resetProfileDraft() {
    setForm(profile ? toStudentProfileForm(profile) : createEmptyStudentProfileForm());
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
          <section
            aria-label="AI career shortcuts"
            className="grid gap-3 sm:grid-cols-2"
          >
            <button
              type="button"
              onClick={() =>
                onNavigate
                  ? onNavigate("/student?section=cvs")
                  : window.location.assign("/student?section=cvs")
              }
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#cfe6da] bg-[#f3faf6] p-4 text-left transition hover:border-[#9dcbb7] hover:bg-[#eaf6ef]"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#06573f] shadow-2xs">
                  <FileText size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#17212c]">
                    Import skills from your CV with AI
                  </p>
                  <p className="text-xs text-[#52606d]">
                    Upload PDF/DOCX, review evidence, and confirm skills in 1 click.
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="shrink-0 text-[#007c5a]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate
                  ? onNavigate("/student?section=recommendations")
                  : window.location.assign("/student?section=recommendations")
              }
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#d5dfe8] bg-white p-4 text-left transition hover:border-[#b7d8c9] hover:bg-[#f7fbf9]"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eef7f3] text-[#06573f]">
                  <Sparkles size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#17212c]">
                    Explore AI Job Matches &amp; Coaching
                  </p>
                  <p className="text-xs text-[#52606d]">
                    {profile?.skills.length
                      ? `Ranked using your ${profile.skills.length} confirmed skill(s) & profile.`
                      : "Add skills to unlock personalized job ranking & fit advice."}
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="shrink-0 text-[#007c5a]" aria-hidden="true" />
            </button>
          </section>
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
              <section className="cm-profile-records" aria-labelledby="education-heading">
                <div className="cm-profile-records__heading">
                  <div><h3 id="education-heading">Education</h3><p>Add schools, qualifications and study dates.</p></div>
                  <Button type="button" size="sm" variant="secondary" disabled={busy || form.education.length >= 20} onClick={() => setForm((current) => ({ ...current, education: [...current.education, { institution: "", qualification: "", startDate: "" }] }))}>Add education</Button>
                </div>
                {form.education.length === 0 ? <p className="cm-profile-records__empty">No education added yet.</p> : form.education.map((entry, index) => (
                  <fieldset className="cm-profile-record" key={`education-${index}`}>
                    <legend>Education {index + 1}</legend>
                    <div className="cm-profile-record__fields">
                      <label className="cm-field-label">School / institution<input className="field" maxLength={200} required value={entry.institution} disabled={busy} onChange={(event) => updateEducation(index, { institution: event.target.value })} /></label>
                      <label className="cm-field-label">Degree / qualification<input className="field" maxLength={200} required value={entry.qualification} disabled={busy} onChange={(event) => updateEducation(index, { qualification: event.target.value })} /></label>
                      <label className="cm-field-label">Major / field of study<input className="field" maxLength={200} value={entry.fieldOfStudy ?? ""} disabled={busy} onChange={(event) => updateEducation(index, { fieldOfStudy: event.target.value })} /></label>
                      <label className="cm-field-label">Education start date<input className="field" type="date" required value={entry.startDate} disabled={busy} onChange={(event) => updateEducation(index, { startDate: event.target.value })} /></label>
                      <label className="cm-field-label">Education end date<input className="field" type="date" min={entry.startDate || undefined} value={entry.endDate ?? ""} disabled={busy} onChange={(event) => updateEducation(index, { endDate: event.target.value || null })} /></label>
                      <label className="cm-field-label cm-profile-record__wide">Education details<textarea className="field" maxLength={2000} value={entry.description ?? ""} disabled={busy} onChange={(event) => updateEducation(index, { description: event.target.value })} /></label>
                    </div>
                    <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Remove education ${index + 1}`} onClick={() => setForm((current) => ({ ...current, education: current.education.filter((_, entryIndex) => entryIndex !== index) }))}>Remove education</Button>
                  </fieldset>
                ))}
                {form.education.length >= 20 && <p className="cm-field-hint" role="status">Maximum of 20 education records.</p>}
              </section>
              <section className="cm-profile-records" aria-labelledby="experience-heading">
                <div className="cm-profile-records__heading">
                  <div><h3 id="experience-heading">Work experience</h3><p>Add roles, employers and employment dates.</p></div>
                  <Button type="button" size="sm" variant="secondary" disabled={busy || form.experience.length >= 20} onClick={() => setForm((current) => ({ ...current, experience: [...current.experience, { employer: "", title: "", startDate: "" }] }))}>Add experience</Button>
                </div>
                {form.experience.length === 0 ? <p className="cm-profile-records__empty">No work experience added yet.</p> : form.experience.map((entry, index) => (
                  <fieldset className="cm-profile-record" key={`experience-${index}`}>
                    <legend>Experience {index + 1}</legend>
                    <div className="cm-profile-record__fields">
                      <label className="cm-field-label">Company<input className="field" maxLength={200} required value={entry.employer} disabled={busy} onChange={(event) => updateExperience(index, { employer: event.target.value })} /></label>
                      <label className="cm-field-label">Position<input className="field" maxLength={200} required value={entry.title} disabled={busy} onChange={(event) => updateExperience(index, { title: event.target.value })} /></label>
                      <label className="cm-field-label">Experience start date<input className="field" type="date" required value={entry.startDate} disabled={busy} onChange={(event) => updateExperience(index, { startDate: event.target.value })} /></label>
                      <label className="cm-field-label">Experience end date<input className="field" type="date" min={entry.startDate || undefined} value={entry.endDate ?? ""} disabled={busy} onChange={(event) => updateExperience(index, { endDate: event.target.value || null })} /></label>
                      <label className="cm-field-label cm-profile-record__wide">Experience details<textarea className="field" maxLength={2000} value={entry.description ?? ""} disabled={busy} onChange={(event) => updateExperience(index, { description: event.target.value })} /></label>
                    </div>
                    <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Remove experience ${index + 1}`} onClick={() => setForm((current) => ({ ...current, experience: current.experience.filter((_, entryIndex) => entryIndex !== index) }))}>Remove experience</Button>
                  </fieldset>
                ))}
                {form.experience.length >= 20 && <p className="cm-field-hint" role="status">Maximum of 20 experience records.</p>}
              </section>
              <section className="cm-profile-records" aria-labelledby="projects-heading">
                <div className="cm-profile-records__heading">
                  <div><h3 id="projects-heading">Projects</h3><p>Share a project name, description and optional link.</p></div>
                  <Button type="button" size="sm" variant="secondary" disabled={busy || form.projects.length >= 20} onClick={() => setForm((current) => ({ ...current, projects: [...current.projects, { name: "", description: "" }] }))}>Add project</Button>
                </div>
                {form.projects.length === 0 ? <p className="cm-profile-records__empty">No projects added yet.</p> : form.projects.map((entry, index) => (
                  <fieldset className="cm-profile-record" key={`project-${index}`}>
                    <legend>Project {index + 1}</legend>
                    <div className="cm-profile-record__fields">
                      <label className="cm-field-label">Project name<input className="field" maxLength={200} required value={entry.name} disabled={busy} onChange={(event) => updateProject(index, { name: event.target.value })} /></label>
                      <label className="cm-field-label">Project URL<input className="field" type="url" maxLength={2048} value={entry.url ?? ""} disabled={busy} onChange={(event) => updateProject(index, { url: event.target.value })} /></label>
                      <label className="cm-field-label cm-profile-record__wide">Project description<textarea className="field" maxLength={2000} required value={entry.description} disabled={busy} onChange={(event) => updateProject(index, { description: event.target.value })} /></label>
                    </div>
                    <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Remove project ${index + 1}`} onClick={() => setForm((current) => ({ ...current, projects: current.projects.filter((_, entryIndex) => entryIndex !== index) }))}>Remove project</Button>
                  </fieldset>
                ))}
                {form.projects.length >= 20 && <p className="cm-field-hint" role="status">Maximum of 20 projects.</p>}
              </section>
              <div className="cm-profile-field cm-profile-field--graduation-year">
                <label className="cm-field-label" htmlFor="profile-graduationYear">Graduation year</label>
                <input className="field" id="profile-graduationYear" type="number" min={1900} max={2100} step={1} value={form.graduationYear} disabled={busy} onChange={(event) => setForm((current) => ({ ...current, graduationYear: event.target.value }))} />
              </div>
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
