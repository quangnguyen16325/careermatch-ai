import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle,
  CloudArrowUp,
  Cpu,
  LockKey,
  ShieldCheck,
} from "@phosphor-icons/react";
import { Button } from "../../../components/ui/Button";
import { useI18n } from "../../../shared/i18n";
import {
  deleteMyCv,
  downloadMyCv,
  getMyCvs,
  getMyProfile,
  replaceMySkills,
  updateMyProfile,
  uploadMyCv,
  type CvListResponse,
  type CvMetadata,
  type CvUploadProgress,
  type StudentProfile,
} from "../api";
import {
  getAiStatus,
  getAnalysis,
  requestCvReview,
  startAnalysis,
  validateCvUpload,
  type AiEngineStatus,
  type CvAnalysis,
  type CvReviewResult,
} from "../api/analysisApi";
import { studentError } from "../studentErrors";
import { CvAnalysisDashboard } from "../components/analysis/CvAnalysisDashboard";
import "../student-cv-analysis.css";
import { CvDeleteDialog } from "../components/cv/CvDeleteDialog";
import { CvDocumentList } from "../components/cv/CvDocumentList";
import { CvUploadPanel } from "../components/cv/CvUploadPanel";
import { makeCvDownload } from "../components/cv/cvPresentation";
import "../student-cv.css";

type AnalysisJob = { cvId: string; id: string };
type ActionKind = "upload" | "general";

const CONSENT_STORAGE_KEY = "careermatch:student:ai-external-consent";

function initialJob(): AnalysisJob | null {
  const params = new URLSearchParams(location.search);
  const cvId = params.get("cvId");
  const id = params.get("analysisId");
  return cvId && id && /^[0-9a-f-]{36}$/i.test(cvId) && /^[0-9a-f-]{36}$/i.test(id)
    ? { cvId, id }
    : null;
}

function readStoredConsent(): boolean {
  try {
    return window.sessionStorage.getItem(CONSENT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function StudentCvsPage({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const ui = useUiCopy();
  const { tx, locale } = useI18n();
  const [list, setList] = useState<CvListResponse | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [aiStatus, setAiStatus] = useState<AiEngineStatus | null>(null);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listError, setListError] = useState("");
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsentState] = useState<boolean>(readStoredConsent);
  const [file, setFile] = useState<File | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<CvUploadProgress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CvMetadata | null>(null);
  const [job, setJob] = useState<AnalysisJob | null>(initialJob);
  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [pollError, setPollError] = useState("");

  // Apply-to-profile & AI review states
  const [applyingSkills, setApplyingSkills] = useState(false);
  const [applySkillsMessage, setApplySkillsMessage] = useState("");
  const [applySkillsError, setApplySkillsError] = useState("");
  const [applyingGoal, setApplyingGoal] = useState(false);
  const [applyGoalMessage, setApplyGoalMessage] = useState("");
  const [cvReview, setCvReview] = useState<(CvReviewResult & { locale: string }) | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const isAnalyzing =
    !!job &&
    (!analysis || analysis.status === "QUEUED" || analysis.status === "PROCESSING") &&
    !pollError;

  const setConsent = useCallback((next: boolean) => {
    setConsentState(next);
    try {
      window.sessionStorage.setItem(CONSENT_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getAiStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {
        // Non-critical status banner
      });
    void getMyProfile()
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch(() => {
        // Profile might not exist yet
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setListError("");
    void getMyCvs(page, 5)
      .then((result) => {
        if (!current) return;
        setList(result);
        if (result.total === 0) setShowUpload(true);
        // Auto-open the most recent analysis if none is currently selected
        setJob((existing) => {
          if (existing) return existing;
          const analyzed = result.items.find((item) => item.latestAnalysis);
          return analyzed?.latestAnalysis
            ? { cvId: analyzed.id, id: analyzed.latestAnalysis.id }
            : null;
        });
      })
      .catch((cause) => {
        if (current) setListError(studentError(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [page, attempt]);

  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let sawRunning = false;
    setPollError("");
    setAnalysis(null);
    setCvReview(null);
    setReviewError("");
    setApplySkillsMessage("");
    setApplySkillsError("");
    setApplyGoalMessage("");

    async function poll() {
      try {
        const result = await getAnalysis(job!.cvId, job!.id, controller.signal);
        if (controller.signal.aborted) return;
        setAnalysis(result);
        if (result.status === "QUEUED" || result.status === "PROCESSING") {
          sawRunning = true;
          if (++tries >= 60) {
            setPollError(
              "Analysis is taking longer than expected. Refresh its status below; a new analysis has not been started.",
            );
          } else {
            timer = setTimeout(() => void poll(), 2000);
          }
        } else if (sawRunning) {
          // Refresh CV cards so the latest analysis badge updates
          setAttempt((current) => current + 1);
        }
      } catch (cause) {
        if (!controller.signal.aborted) setPollError(studentError(cause));
      }
    }

    void poll();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [job, pollAttempt]);

  const confirmedSkillIds = useMemo(
    () => new Set((profile?.skills ?? []).map((s) => s.skillId)),
    [profile],
  );

  async function action(work: () => Promise<void>, kind: ActionKind = "general") {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    if (kind === "upload") {
      setUploadError("");
      setUploading(true);
    }
    try {
      await work();
    } catch (cause) {
      const friendly = studentError(cause);
      if (kind === "upload") setUploadError(friendly);
      else setError(friendly);
    } finally {
      if (kind === "upload") setUploading(false);
      setBusy(false);
    }
  }

  function refreshList() {
    setListError("");
    setAttempt((current) => current + 1);
  }

  function selectFile(nextFile: File | null) {
    setFile(nextFile);
    setUploadProgress(null);
    setUploadError("");
    setError("");
    setMessage("");
  }

  async function upload() {
    if (!file || busy) return;
    const validation = validateCvUpload(file);
    if (validation) {
      setUploadError(validation);
      return;
    }
    await action(async () => {
      setUploadProgress({ loaded: 0, total: file.size, percentage: null });
      await uploadMyCv(file, (progress) => setUploadProgress(progress));
      setFile(null);
      setUploadProgress(null);
      setShowUpload(false);
      setMessage("CV uploaded. Click Analyze CV below to extract skills and get AI feedback.");
      setPage(1);
      refreshList();
    }, "upload");
  }

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void upload();
  }

  function analyze(cv: CvMetadata) {
    if (aiStatus?.requiresExternalConsent && !consent) {
      setError(
        `Enable "Allow external AI processing (${aiStatus.provider})" above before starting AI analysis.`,
      );
      document
        .getElementById("ai-consent-banner")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    void action(async () => {
      const result = await startAnalysis(cv.id, consent);
      setAnalysis(result);
      setJob({ cvId: cv.id, id: result.id });
      const params = new URLSearchParams({
        section: "cvs",
        cvId: cv.id,
        analysisId: result.id,
      });
      history.replaceState(null, "", `/student?${params}`);
      document
        .getElementById("cv-analysis-anchor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function viewLatestAnalysis(cv: CvMetadata) {
    if (!cv.latestAnalysis) return;
    setJob({ cvId: cv.id, id: cv.latestAnalysis.id });
    const params = new URLSearchParams({
      section: "cvs",
      cvId: cv.id,
      analysisId: cv.latestAnalysis.id,
    });
    history.replaceState(null, "", `/student?${params}`);
    setTimeout(() => {
      document
        .getElementById("cv-analysis-anchor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function retryAnalysis() {
    const cv = list?.items.find((item) => item.id === job?.cvId);
    if (cv) analyze(cv);
    else {
      setPollError(
        "This CV is not on the current page. Find it in your documents before starting a new analysis.",
      );
    }
  }

  async function applySkillsToProfile(skillIdsToAdd: string[]) {
    if (!skillIdsToAdd.length || applyingSkills) return;
    setApplyingSkills(true);
    setApplySkillsMessage("");
    setApplySkillsError("");
    try {
      const latestProfile = await getMyProfile();
      const existingMap = new Map(
        latestProfile.skills.map((s) => [s.skillId, s.level]),
      );
      for (const skillId of skillIdsToAdd) {
        if (!existingMap.has(skillId)) {
          existingMap.set(skillId, null);
        }
      }
      const merged = Array.from(existingMap.entries()).map(([skillId, level]) => ({
        skillId,
        level,
      }));
      const updated = await replaceMySkills({
        expectedVersion: latestProfile.version,
        skills: merged,
      });
      setProfile(updated);
      setApplySkillsMessage(
        `Added ${skillIdsToAdd.length} confirmed ${skillIdsToAdd.length === 1 ? "skill" : "skills"} to your profile. Your AI job matches are now updated!`,
      );
    } catch (cause) {
      setApplySkillsError(studentError(cause));
    } finally {
      setApplyingSkills(false);
    }
  }

  async function applyCareerGoalToProfile(goal: string) {
    if (!goal.trim() || applyingGoal) return;
    setApplyingGoal(true);
    setApplyGoalMessage("");
    try {
      const latestProfile = await getMyProfile();
      const updated = await updateMyProfile({
        careerGoal: goal.trim().slice(0, 2000),
        expectedVersion: latestProfile.version,
      });
      setProfile(updated);
      setApplyGoalMessage("Saved to your profile!");
    } catch (cause) {
      setError(studentError(cause));
    } finally {
      setApplyingGoal(false);
    }
  }

  async function generateCvReview() {
    if (!analysis || reviewLoading) return;
    if (aiStatus?.requiresExternalConsent && !consent) {
      setReviewError(
        tx(`Please enable "Allow external AI processing (${aiStatus.provider})" above to generate a live AI review.`, `Hãy bật quyền xử lý AI (${aiStatus.provider}) để nhận đánh giá CV.`),
      );
      return;
    }
    setReviewLoading(true);
    setReviewError("");
    try {
      const review = await requestCvReview(analysis.cvId, analysis.id, consent, locale);
      setCvReview({ ...review, locale });
    } catch (cause) {
      setReviewError(studentError(cause));
    } finally {
      setReviewLoading(false);
    }
  }

  function remove(cv: CvMetadata) {
    void action(async () => {
      await deleteMyCv(cv.id);
      setDeleteTarget(null);
      setMessage("CV deleted.");
      if (job?.cvId === cv.id) {
        setJob(null);
        setAnalysis(null);
        setPollError("");
        history.replaceState(null, "", "/student?section=cvs");
      }
      if (list?.items.length === 1 && page > 1) setPage((current) => current - 1);
      else refreshList();
    });
  }

  function download(cv: CvMetadata) {
    void action(async () => {
      const blob = await downloadMyCv(cv.id);
      makeCvDownload(blob, cv.originalName);
    });
  }

  function openUpload() {
    setShowUpload(true);
    setTimeout(() => {
      document
        .getElementById("cv-upload-anchor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }

  const uploadVisible =
    showUpload || (!loading && list !== null && list.items.length === 0);

  return (
    <div className="cm-cv-page">
      <header className="cm-cv-page-header">
        <div className="cm-cv-page-header__copy">
          <p className="cm-cv-eyebrow">
            {tx("Career workspace", "Không gian sự nghiệp")}{" "}
            <span aria-hidden="true">/</span> {tx("CVs & AI", "CV & AI")}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
            {tx("My CVs & AI Review", "CV & Đánh giá bằng AI")}
          </h1>
          <p>
            {tx(
              "Upload a CV, extract verified skills with AI, get actionable CV coaching, and confirm skills into your profile.",
              "Tải lên CV, trích xuất kỹ năng với dẫn chứng bằng AI, nhận góp ý cải thiện CV và xác nhận kỹ năng vào hồ sơ.",
            )}
          </p>
        </div>
        <div className="cm-cv-page-header__actions">
          <Button
            icon={<CloudArrowUp size={18} weight="duotone" aria-hidden="true" />}
            onClick={() => (uploadVisible ? setShowUpload(false) : openUpload())}
          >
            {uploadVisible
              ? tx("Hide upload", "Ẩn khung tải lên")
              : tx("Upload a CV", "Tải lên CV")}
          </Button>
        </div>
      </header>

      <section
        id="ai-consent-banner"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
          consent || !aiStatus?.requiresExternalConsent
            ? "border-[var(--cm-accent-border)] bg-[var(--cm-accent-soft)]"
            : "border-[var(--cm-amber-border)] bg-[var(--cm-amber-soft)]"
        }`}
        aria-label={tx(
          "AI privacy and external processing consent",
          "Quyền riêng tư và chấp thuận xử lý AI",
        )}
      >
        <div className="flex items-center gap-2.5 text-xs text-[var(--cm-ink-secondary)]">
          <LockKey
            size={16}
            weight="duotone"
            className="shrink-0 text-[var(--cm-accent)]"
            aria-hidden="true"
          />
          <span>
            {aiStatus ? (
              <strong className="inline-flex items-center gap-1 text-[var(--cm-ink)]">
                <Cpu size={14} weight="duotone" aria-hidden="true" />
                {aiStatus.provider}
                {aiStatus.model ? ` (${aiStatus.model})` : ""}
              </strong>
            ) : (
              <strong className="text-[var(--cm-ink)]">
                {tx("Private CV workspace", "Kho CV riêng tư")}
              </strong>
            )}
            {" · "}
            {tx(
              "Contacts are masked before AI analysis; profile changes require your confirmation.",
              "Thông tin liên hệ được che trước khi AI phân tích; mọi thay đổi hồ sơ đều cần bạn xác nhận.",
            )}
          </span>
        </div>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[var(--cm-line-strong)] bg-[var(--cm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--cm-ink)]">
          <input
            type="checkbox"
            className="size-3.5 accent-emerald-600"
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              if (event.target.checked) setError("");
            }}
          />
          <ShieldCheck
            size={15}
            weight="duotone"
            className="text-[var(--cm-accent)]"
            aria-hidden="true"
          />
          <span>
            {tx("Allow external AI processing", "Cho phép xử lý AI bên ngoài")}
          </span>
        </label>
      </section>

      {error && (
        <div className="cm-cv-operation-error" role="alert">
          <span>{ui(error)}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label={tx("Dismiss message", "Đóng thông báo")}
          >
            ×
          </button>
        </div>
      )}
      {message && (
        <div className="cm-cv-success-toast" role="status">
          <CheckCircle size={17} weight="duotone" aria-hidden="true" />
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label={tx("Dismiss message", "Đóng thông báo")}
          >
            ×
          </button>
        </div>
      )}

      {uploadVisible && (
        <div id="cv-upload-anchor">
          <CvUploadPanel
            file={file}
            onFileChange={selectFile}
            onUpload={submitUpload}
            uploading={uploading}
            progress={uploadProgress}
            uploadError={uploadError}
            onRetry={() => void upload()}
            consent={consent}
            onConsentChange={setConsent}
          />
        </div>
      )}

      <CvDocumentList
        list={list}
        loading={loading}
        error={listError}
        page={page}
        busy={busy}
        analyzing={isAnalyzing}
        onRefresh={refreshList}
        onRetry={refreshList}
        onPageChange={setPage}
        onDownload={download}
        onAnalyze={analyze}
        onViewAnalysis={viewLatestAnalysis}
        onDelete={setDeleteTarget}
        onUploadFirst={openUpload}
      />

      <div id="cv-analysis-anchor">
        {job && (
          <CvAnalysisDashboard
            analysis={analysis}
            loading={isAnalyzing}
            error={pollError}
            onRefresh={() => setPollAttempt((current) => current + 1)}
            onRetryAnalysis={retryAnalysis}
            confirmedSkillIds={confirmedSkillIds}
            onApplySkills={applySkillsToProfile}
            applyingSkills={applyingSkills}
            applySkillsMessage={applySkillsMessage}
            applySkillsError={applySkillsError}
            onApplyCareerGoal={applyCareerGoalToProfile}
            applyingGoal={applyingGoal}
            applyGoalMessage={applyGoalMessage}
            cvReview={cvReview?.locale === locale ? cvReview : null}
            reviewLoading={reviewLoading}
            reviewError={reviewError}
            onRequestReview={() => void generateCvReview()}
            onExploreMatches={
              onNavigate
                ? () => onNavigate("/student?section=recommendations")
                : () => window.location.assign("/student?section=recommendations")
            }
          />
        )}
      </div>

      <CvDeleteDialog
        cv={deleteTarget}
        deleting={busy && !!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && remove(deleteTarget)}
      />
    </div>
  );
}
