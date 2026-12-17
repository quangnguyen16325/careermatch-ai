import { StudentProfileMedia } from "../components/StudentProfileMedia";
import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  Check,
  CircleNotch,
  FileText,
  Plus,
  Sparkle,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { ApiError } from "../../../shared/api";
import { useI18n } from "../../../shared/i18n";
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
  ["fullName", "Full name", "Họ và tên", 120],
  ["headline", "Headline", "Tiêu đề hồ sơ", 160],
  ["location", "Location", "Địa điểm", 160],
  ["biography", "About you", "Giới thiệu bản thân", 5000],
  ["careerGoal", "Career goal", "Mục tiêu nghề nghiệp", 2000],
] as const;

export function StudentProfilePage({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const ui = useUiCopy();
  const { tx } = useI18n();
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
      formBase
        ? toStudentProfileForm(formBase)
        : createEmptyStudentProfileForm(),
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
        ? await updateMyProfile({
            ...data,
            expectedVersion: formBase!.version,
          })
        : await createMyProfile(data);
      setProfile(result);
      setFormBase(result);
      setNeedsProfileReview(false);
      setForm(toStudentProfileForm(result));
      setMessage(tx("Profile saved.", "Đã lưu hồ sơ thành công."));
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
    const decision = reconcileProfileRefresh(
      current.formBase,
      dirtyNow,
      latest,
    );
    if (decision.syncForm) setForm(toStudentProfileForm(latest));
    if (decision.advanceVersion) setFormBase(latest);
    if (decision.needsReview) {
      setNeedsProfileReview(true);
      setError(
        tx(
          "Profile details changed elsewhere. Your draft is preserved. Review it before using Reset changes to load the latest saved details.",
          "Hồ sơ đã được cập nhật ở nơi khác. Bản nháp của bạn vẫn được giữ nguyên. Hãy kiểm tra trước khi đặt lại để tải dữ liệu mới nhất.",
        ),
      );
    }
  }

  function resetProfileDraft() {
    setForm(
      profile ? toStudentProfileForm(profile) : createEmptyStudentProfileForm(),
    );
    setFormBase(profile);
    setNeedsProfileReview(false);
    setError("");
  }

  function scrollTo(id: string) {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="cm-profile-page">
      <header className="cm-page-heading">
        <div>
          <p className="cm-eyebrow">
            {tx("Your career workspace", "Không gian sự nghiệp")}{" "}
            <span aria-hidden="true">/</span> {tx("Profile", "Hồ sơ")}
          </p>
          <h1>{tx("My profile", "Hồ sơ của tôi")}</h1>
          <p>
            {tx(
              "Bring your experience, goals and strengths together in one place.",
              "Tổng hợp kinh nghiệm, mục tiêu và thế mạnh của bạn tại một nơi duy nhất.",
            )}
          </p>
        </div>
        {profile && (
          <span className="cm-profile-status">
            <span /> {tx("Profile saved", "Đã lưu hồ sơ")}
          </span>
        )}
      </header>

      {loading ? (
        <Card padding="lg" className="cm-loading-card">
          <CircleNotch
            className="cm-spin"
            size={20}
            weight="bold"
            aria-hidden="true"
          />
          <p role="status">
            {tx("Loading your profile…", "Đang tải hồ sơ của bạn…")}
          </p>
        </Card>
      ) : ready ? (
        <>
          <StudentProfileSummary
            profile={profile}
            onEditProfile={() => scrollTo(profile ? "student-profile-media" : "student-profile-form")}
            onEditSkills={() => scrollTo("student-skill-editor")}
          />

          <section
            aria-label={tx("AI career shortcuts", "Lối tắt AI nghề nghiệp")}
            className="grid gap-3.5 sm:grid-cols-2"
          >
            <button
              type="button"
              onClick={() =>
                onNavigate
                  ? onNavigate("/student?section=cvs")
                  : window.location.assign("/student?section=cvs")
              }
              className="cm-shortcut-card"
            >
              <div className="flex items-center gap-3.5">
                <span className="cm-icon-badge cm-icon-badge--emerald size-11">
                  <FileText size={20} weight="duotone" aria-hidden="true" />
                </span>
                <div>
                  <p className="cm-shortcut-card__title">
                    {tx(
                      "Import skills from your CV with AI",
                      "Nhập kỹ năng từ CV bằng AI",
                    )}
                  </p>
                  <p className="cm-shortcut-card__desc">
                    {tx(
                      "Upload PDF/DOCX, review evidence, and confirm skills in 1 click.",
                      "Tải lên PDF/DOCX, xem dẫn chứng và xác nhận kỹ năng chỉ với 1 chạm.",
                    )}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={18}
                weight="bold"
                className="shrink-0 text-[var(--cm-accent)]"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate
                  ? onNavigate("/student?section=recommendations")
                  : window.location.assign("/student?section=recommendations")
              }
              className="cm-shortcut-card cm-shortcut-card--ai"
            >
              <div className="flex items-center gap-3.5">
                <span className="cm-icon-badge cm-icon-badge--violet size-11">
                  <Sparkle size={20} weight="duotone" aria-hidden="true" />
                </span>
                <div>
                  <p className="cm-shortcut-card__title">
                    {tx(
                      "Explore AI Job Matches & Coaching",
                      "Khám phá Gợi ý việc làm & Tư vấn AI",
                    )}
                  </p>
                  <p className="cm-shortcut-card__desc">
                    {profile?.skills.length
                      ? tx(
                          `Ranked using your ${profile.skills.length} confirmed skill(s) & profile.`,
                          `Xếp hạng dựa trên ${profile.skills.length} kỹ năng đã xác nhận & hồ sơ của bạn.`,
                        )
                      : tx(
                          "Add skills to unlock personalized job ranking & fit advice.",
                          "Thêm kỹ năng để mở khóa xếp hạng việc làm và tư vấn mức độ phù hợp.",
                        )}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={18}
                weight="bold"
                className="shrink-0 text-[var(--cm-ai)]"
                aria-hidden="true"
              />
            </button>
          </section>

          {profile && <Card id="student-profile-media" padding="lg" className="cm-profile-form-card"><StudentProfileMedia profile={profile} onChange={onSkillProfileChange} disabled={busy} /></Card>}
          <div className="cm-profile-workspace">
            <Card
              id="student-profile-form"
              padding="lg"
              className="cm-profile-form-card"
            >
              <div className="cm-section-heading">
                <span className="cm-section-heading__icon">
                  <Sparkle size={19} weight="duotone" aria-hidden="true" />
                </span>
                <div>
                  <p className="cm-eyebrow">
                    {tx("The essentials", "Thông tin cơ bản")}
                  </p>
                  <h2>{tx("Profile details", "Chi tiết hồ sơ")}</h2>
                  <p>
                    {tx(
                      "Tell employers what you’re working toward.",
                      "Chia sẻ định hướng và năng lực của bạn với nhà tuyển dụng.",
                    )}
                  </p>
                </div>
                {profileDirty && (
                  <span className="cm-unsaved-badge">
                    <span aria-hidden="true" />{" "}
                    {tx("Unsaved changes", "Chưa lưu thay đổi")}
                  </span>
                )}
              </div>

              <p className="cm-form-intro">
                {tx(
                  "CV analysis suggestions stay separate and won’t overwrite the information you save here.",
                  "Gợi ý từ phân tích CV được tách riêng và sẽ không tự động ghi đè thông tin bạn lưu tại đây.",
                )}
              </p>

              {error && (
                <p role="alert" className="cm-form-alert">
                  <WarningCircle size={18} weight="duotone" aria-hidden="true" />
                  {ui(error)}
                </p>
              )}

              <form className="cm-profile-form" onSubmit={(e) => void save(e)}>
                {fields.map(([key, enLabel, viLabel, max]) => (
                  <div
                    className={`cm-profile-field cm-profile-field--${key}`}
                    key={key}
                  >
                    <label
                      className="cm-field-label"
                      htmlFor={`profile-${key}`}
                    >
                      {tx(enLabel, viLabel)}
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
                        placeholder={
                          key === "biography"
                            ? tx(
                                "A few lines about your background, interests and strengths…",
                                "Vài dòng về nền tảng học vấn, đam mê và thế mạnh của bạn…",
                              )
                            : tx(
                                "What kind of opportunity are you working toward?",
                                "Bạn đang hướng tới vị trí hoặc cơ hội nghề nghiệp nào?",
                              )
                        }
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
                        placeholder={
                          key === "fullName"
                            ? tx("Your full name", "Họ và tên đầy đủ")
                            : key === "headline"
                              ? tx(
                                  "e.g. Computer science student · Frontend developer",
                                  "VD: Sinh viên CNTT · Lập trình viên Full-Stack",
                                )
                              : key === "location"
                                ? tx("City, country", "Thành phố, quốc gia")
                                : ""
                        }
                      />
                    )}
                  </div>
                ))}

                <section
                  className="cm-profile-records"
                  aria-labelledby="education-heading"
                >
                  <div className="cm-profile-records__heading">
                    <div>
                      <h3 id="education-heading">
                        {tx("Education", "Học vấn")}
                      </h3>
                      <p>
                        {tx(
                          "Add schools, qualifications and study dates.",
                          "Thêm trường học, bằng cấp và thời gian học tập.",
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="soft"
                      icon={<Plus size={15} weight="bold" aria-hidden="true" />}
                      disabled={busy || form.education.length >= 20}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          education: [
                            ...current.education,
                            {
                              institution: "",
                              qualification: "",
                              startDate: "",
                            },
                          ],
                        }))
                      }
                    >
                      {tx("Add education", "Thêm học vấn")}
                    </Button>
                  </div>
                  {form.education.length === 0 ? (
                    <p className="cm-profile-records__empty">
                      {tx(
                        "No education added yet.",
                        "Chưa có thông tin học vấn nào.",
                      )}
                    </p>
                  ) : (
                    form.education.map((entry, index) => (
                      <fieldset
                        className="cm-profile-record"
                        key={`education-${index}`}
                      >
                        <legend>
                          {tx(`Education ${index + 1}`, `Học vấn ${index + 1}`)}
                        </legend>
                        <div className="cm-profile-record__fields">
                          <label className="cm-field-label">
                            {tx("School / institution", "Trường / Cơ sở đào tạo")}
                            <input
                              className="field"
                              maxLength={200}
                              required
                              value={entry.institution}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  institution: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Degree / qualification", "Bằng cấp / Chứng chỉ")}
                            <input
                              className="field"
                              maxLength={200}
                              required
                              value={entry.qualification}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  qualification: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Major / field of study", "Chuyên ngành")}
                            <input
                              className="field"
                              maxLength={200}
                              value={entry.fieldOfStudy ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  fieldOfStudy: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Education start date", "Ngày bắt đầu")}
                            <input
                              className="field"
                              type="date"
                              required
                              value={entry.startDate}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  startDate: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Education end date", "Ngày kết thúc")}
                            <input
                              className="field"
                              type="date"
                              min={entry.startDate || undefined}
                              value={entry.endDate ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  endDate: event.target.value || null,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label cm-profile-record__wide">
                            {tx("Education details", "Chi tiết học tập / GPA")}
                            <textarea
                              className="field"
                              maxLength={2000}
                              value={entry.description ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateEducation(index, {
                                  description: event.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          icon={<Trash size={14} weight="duotone" aria-hidden="true" />}
                          disabled={busy}
                          aria-label={ui("Remove education {0}", index + 1)}
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              education: current.education.filter(
                                (_, entryIndex) => entryIndex !== index,
                              ),
                            }))
                          }
                        >
                          {tx("Remove education", "Xóa mục học vấn")}
                        </Button>
                      </fieldset>
                    ))
                  )}
                  {form.education.length >= 20 && (
                    <p className="cm-field-hint" role="status">
                      {tx(
                        "Maximum of 20 education records.",
                        "Tối đa 20 mục học vấn.",
                      )}
                    </p>
                  )}
                </section>

                <section
                  className="cm-profile-records"
                  aria-labelledby="experience-heading"
                >
                  <div className="cm-profile-records__heading">
                    <div>
                      <h3 id="experience-heading">
                        {tx("Work experience", "Kinh nghiệm làm việc")}
                      </h3>
                      <p>
                        {tx(
                          "Add roles, employers and employment dates.",
                          "Thêm vị trí công việc, công ty và thời gian làm việc.",
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="soft"
                      icon={<Plus size={15} weight="bold" aria-hidden="true" />}
                      disabled={busy || form.experience.length >= 20}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          experience: [
                            ...current.experience,
                            { employer: "", title: "", startDate: "" },
                          ],
                        }))
                      }
                    >
                      {tx("Add experience", "Thêm kinh nghiệm")}
                    </Button>
                  </div>
                  {form.experience.length === 0 ? (
                    <p className="cm-profile-records__empty">
                      {tx(
                        "No work experience added yet.",
                        "Chưa có kinh nghiệm làm việc nào.",
                      )}
                    </p>
                  ) : (
                    form.experience.map((entry, index) => (
                      <fieldset
                        className="cm-profile-record"
                        key={`experience-${index}`}
                      >
                        <legend>
                          {tx(
                            `Experience ${index + 1}`,
                            `Kinh nghiệm ${index + 1}`,
                          )}
                        </legend>
                        <div className="cm-profile-record__fields">
                          <label className="cm-field-label">
                            {tx("Company", "Công ty")}
                            <input
                              className="field"
                              maxLength={200}
                              required
                              value={entry.employer}
                              disabled={busy}
                              onChange={(event) =>
                                updateExperience(index, {
                                  employer: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Position", "Vị trí")}
                            <input
                              className="field"
                              maxLength={200}
                              required
                              value={entry.title}
                              disabled={busy}
                              onChange={(event) =>
                                updateExperience(index, {
                                  title: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Experience start date", "Ngày bắt đầu")}
                            <input
                              className="field"
                              type="date"
                              required
                              value={entry.startDate}
                              disabled={busy}
                              onChange={(event) =>
                                updateExperience(index, {
                                  startDate: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Experience end date", "Ngày kết thúc")}
                            <input
                              className="field"
                              type="date"
                              min={entry.startDate || undefined}
                              value={entry.endDate ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateExperience(index, {
                                  endDate: event.target.value || null,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label cm-profile-record__wide">
                            {tx("Experience details", "Mô tả công việc")}
                            <textarea
                              className="field"
                              maxLength={2000}
                              value={entry.description ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateExperience(index, {
                                  description: event.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          icon={<Trash size={14} weight="duotone" aria-hidden="true" />}
                          disabled={busy}
                          aria-label={ui("Remove experience {0}", index + 1)}
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              experience: current.experience.filter(
                                (_, entryIndex) => entryIndex !== index,
                              ),
                            }))
                          }
                        >
                          {tx("Remove experience", "Xóa kinh nghiệm")}
                        </Button>
                      </fieldset>
                    ))
                  )}
                  {form.experience.length >= 20 && (
                    <p className="cm-field-hint" role="status">
                      {tx(
                        "Maximum of 20 experience records.",
                        "Tối đa 20 mục kinh nghiệm.",
                      )}
                    </p>
                  )}
                </section>

                <section
                  className="cm-profile-records"
                  aria-labelledby="projects-heading"
                >
                  <div className="cm-profile-records__heading">
                    <div>
                      <h3 id="projects-heading">
                        {tx("Projects", "Dự án nổi bật")}
                      </h3>
                      <p>
                        {tx(
                          "Share a project name, description and optional link.",
                          "Chia sẻ tên dự án, mô tả chi tiết và đường dẫn (nếu có).",
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="soft"
                      icon={<Plus size={15} weight="bold" aria-hidden="true" />}
                      disabled={busy || form.projects.length >= 20}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          projects: [
                            ...current.projects,
                            { name: "", description: "" },
                          ],
                        }))
                      }
                    >
                      {tx("Add project", "Thêm dự án")}
                    </Button>
                  </div>
                  {form.projects.length === 0 ? (
                    <p className="cm-profile-records__empty">
                      {tx("No projects added yet.", "Chưa có dự án nào.")}
                    </p>
                  ) : (
                    form.projects.map((entry, index) => (
                      <fieldset
                        className="cm-profile-record"
                        key={`project-${index}`}
                      >
                        <legend>
                          {tx(`Project ${index + 1}`, `Dự án ${index + 1}`)}
                        </legend>
                        <div className="cm-profile-record__fields">
                          <label className="cm-field-label">
                            {tx("Project name", "Tên dự án")}
                            <input
                              className="field"
                              maxLength={200}
                              required
                              value={entry.name}
                              disabled={busy}
                              onChange={(event) =>
                                updateProject(index, {
                                  name: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label">
                            {tx("Project URL", "Đường dẫn dự án")}
                            <input
                              className="field"
                              type="url"
                              maxLength={2048}
                              value={entry.url ?? ""}
                              disabled={busy}
                              onChange={(event) =>
                                updateProject(index, {
                                  url: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="cm-field-label cm-profile-record__wide">
                            {tx("Project description", "Mô tả dự án")}
                            <textarea
                              className="field"
                              maxLength={2000}
                              required
                              value={entry.description}
                              disabled={busy}
                              onChange={(event) =>
                                updateProject(index, {
                                  description: event.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          icon={<Trash size={14} weight="duotone" aria-hidden="true" />}
                          disabled={busy}
                          aria-label={ui("Remove project {0}", index + 1)}
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              projects: current.projects.filter(
                                (_, entryIndex) => entryIndex !== index,
                              ),
                            }))
                          }
                        >
                          {tx("Remove project", "Xóa dự án")}
                        </Button>
                      </fieldset>
                    ))
                  )}
                  {form.projects.length >= 20 && (
                    <p className="cm-field-hint" role="status">
                      {tx("Maximum of 20 projects.", "Tối đa 20 dự án.")}
                    </p>
                  )}
                </section>

                <div className="cm-profile-field cm-profile-field--graduation-year">
                  <label
                    className="cm-field-label"
                    htmlFor="profile-graduationYear"
                  >
                    {tx("Graduation year", "Năm tốt nghiệp dự kiến")}
                  </label>
                  <input
                    className="field"
                    id="profile-graduationYear"
                    type="number"
                    min={1900}
                    max={2100}
                    step={1}
                    value={form.graduationYear}
                    disabled={busy}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        graduationYear: event.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cm-profile-form-actions">
                  <Button
                    type="submit"
                    size="lg"
                    loading={busy}
                    aria-label={tx("Save profile", "Lưu hồ sơ")}
                    disabled={busy || !profileDirty || needsProfileReview}
                  >
                    {busy ? (
                      tx("Saving…", "Đang lưu…")
                    ) : (
                      <>
                        {profile
                          ? tx("Save changes", "Lưu thay đổi")
                          : tx("Create profile", "Tạo hồ sơ")}{" "}
                        <ArrowRight size={17} weight="bold" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy || !profileDirty}
                    onClick={resetProfileDraft}
                  >
                    {tx("Reset changes", "Hoàn tác")}
                  </Button>
                  <Button
                    className="cm-reload-profile"
                    variant="ghost"
                    disabled={busy || profileDirty}
                    onClick={() => setAttempt((current) => current + 1)}
                    icon={
                      <ArrowCounterClockwise
                        size={15}
                        weight="bold"
                        aria-hidden="true"
                      />
                    }
                  >
                    {tx("Reload saved profile", "Tải lại hồ sơ")}
                  </Button>
                  {message && (
                    <p role="status" className="cm-save-notice">
                      <Check size={16} weight="bold" aria-hidden="true" />
                      {message}
                    </p>
                  )}
                </div>
              </form>
            </Card>

            {profile ? (
              <StudentSkillEditor
                profile={profile}
                onProfileChange={onSkillProfileChange}
              />
            ) : (
              <Card
                id="student-skill-editor"
                padding="lg"
                className="cm-skill-locked"
              >
                <span className="cm-section-heading__icon">
                  <WarningCircle size={19} weight="duotone" aria-hidden="true" />
                </span>
                <h2>{tx("Skills & expertise", "Kỹ năng & Chuyên môn")}</h2>
                <p>
                  {tx(
                    "Create your profile first. Your saved profile version keeps skill updates in sync.",
                    "Hãy tạo hồ sơ trước. Phiên bản hồ sơ đã lưu sẽ đồng bộ các cập nhật kỹ năng của bạn.",
                  )}
                </p>
                <Button
                  size="sm"
                  variant="soft"
                  onClick={() => scrollTo("student-profile-form")}
                >
                  {tx("Complete profile", "Hoàn thiện hồ sơ")}{" "}
                  <ArrowRight size={15} weight="bold" aria-hidden="true" />
                </Button>
              </Card>
            )}
          </div>
        </>
      ) : (
        <Card padding="lg" className="cm-load-error">
          <span className="cm-load-error__icon">
            <WarningCircle size={22} weight="duotone" aria-hidden="true" />
          </span>
          <h2>
            {tx(
              "We couldn’t load your profile",
              "Không thể tải hồ sơ của bạn",
            )}
          </h2>
          <p role="alert">
            {error ||
              tx(
                "Please try again. Your saved information has not been changed.",
                "Vui lòng thử lại. Dữ liệu đã lưu của bạn vẫn an toàn.",
              )}
          </p>
          <Button
            className="mt-5"
            variant="secondary"
            icon={
              <ArrowCounterClockwise
                size={16}
                weight="bold"
                aria-hidden="true"
              />
            }
            onClick={() => setAttempt((current) => current + 1)}
          >
            {tx("Try again", "Thử lại")}
          </Button>
        </Card>
      )}
    </div>
  );
}
