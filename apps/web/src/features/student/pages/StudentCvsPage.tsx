import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, LockKeyhole, UploadCloud } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import {
  deleteMyCv,
  downloadMyCv,
  getMyCvs,
  uploadMyCv,
  type CvListResponse,
  type CvMetadata,
  type CvUploadProgress,
} from "../api";
import { getAnalysis, startAnalysis, validateCvUpload, type CvAnalysis } from "../api/analysisApi";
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

function initialJob(): AnalysisJob | null {
  const params = new URLSearchParams(location.search);
  const cvId = params.get("cvId");
  const id = params.get("analysisId");
  return cvId && id && /^[0-9a-f-]{36}$/i.test(cvId) && /^[0-9a-f-]{36}$/i.test(id)
    ? { cvId, id }
    : null;
}

export function StudentCvsPage() {
  const [list, setList] = useState<CvListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listError, setListError] = useState("");
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<CvUploadProgress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CvMetadata | null>(null);
  const [job, setJob] = useState<AnalysisJob | null>(initialJob);
  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [pollError, setPollError] = useState("");
  const isAnalyzing = !!job && (!analysis || analysis.status === "QUEUED" || analysis.status === "PROCESSING") && !pollError;

  useEffect(() => {
    let current = true;
    setLoading(true);
    setListError("");
    void getMyCvs(page, 10)
      .then((result) => { if (current) setList(result); })
      .catch((cause) => { if (current) setListError(studentError(cause)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [page, attempt]);

  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    setPollError("");
    setAnalysis(null);

    async function poll() {
      try {
        const result = await getAnalysis(job!.cvId, job!.id, controller.signal);
        if (controller.signal.aborted) return;
        setAnalysis(result);
        if (result.status === "QUEUED" || result.status === "PROCESSING") {
          if (++tries >= 60) {
            setPollError("Analysis is taking longer than expected. Refresh its status below; a new analysis has not been started.");
          } else {
            timer = setTimeout(() => void poll(), 2000);
          }
        }
      } catch (cause) {
        if (!controller.signal.aborted) setPollError(studentError(cause));
      }
    }

    void poll();
    return () => { controller.abort(); if (timer) clearTimeout(timer); };
  }, [job, pollAttempt]);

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
      setMessage("CV uploaded.");
      setPage(1);
      refreshList();
    }, "upload");
  }

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void upload();
  }

  function analyze(cv: CvMetadata) {
    void action(async () => {
      const result = await startAnalysis(cv.id, consent);
      setAnalysis(result);
      setJob({ cvId: cv.id, id: result.id });
      const params = new URLSearchParams({ section: "cvs", cvId: cv.id, analysisId: result.id });
      history.replaceState(null, "", `/student?${params}`);
    });
  }

  function retryAnalysis() {
    const cv = list?.items.find(item => item.id === job?.cvId);
    if (cv) analyze(cv);
    else setPollError("This CV is not on the current page. Find it in your documents before starting a new analysis.");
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

  function scrollToUpload() {
    document.getElementById("cv-upload-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="cm-cv-page">
      <header className="cm-cv-page-header">
        <div className="cm-cv-page-header__copy">
          <p className="cm-cv-eyebrow">Career workspace <span aria-hidden="true">/</span> Documents</p>
          <h2>My CVs</h2>
          <p>Keep your career story close. Upload, review, and choose when a CV is ready for analysis.</p>
        </div>
        <div className="cm-cv-page-header__actions">
          <span className="cm-cv-privacy-pill"><LockKeyhole size={15} aria-hidden="true" /> Private workspace</span>
          <Button onClick={scrollToUpload}><UploadCloud size={17} aria-hidden="true" /> Upload a CV</Button>
        </div>
      </header>

      <section className="cm-cv-assurance" aria-label="CV privacy information">
        <span className="cm-cv-assurance__icon"><BadgeCheck size={18} aria-hidden="true" /></span>
        <p><strong>Your documents belong to you.</strong> CVs are stored privately. External AI processing only happens when you explicitly opt in before starting an analysis.</p>
        <span className="cm-cv-assurance__formats">PDF <span aria-hidden="true">·</span> DOCX <span aria-hidden="true">·</span> 10 MiB max</span>
      </section>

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

      {error && <div className="cm-cv-operation-error" role="alert"><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="Dismiss message">×</button></div>}
      {message && <div className="cm-cv-success-toast" role="status"><BadgeCheck size={17} aria-hidden="true" /><span>{message}</span><button type="button" onClick={() => setMessage("")} aria-label="Dismiss message">×</button></div>}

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
        onDelete={setDeleteTarget}
        onUploadFirst={scrollToUpload}
      />

      {job && <CvAnalysisDashboard analysis={analysis} loading={isAnalyzing} error={pollError} onRefresh={() => setPollAttempt((current) => current + 1)} onRetryAnalysis={retryAnalysis} />}

      <CvDeleteDialog cv={deleteTarget} deleting={busy && !!deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && remove(deleteTarget)} />
    </div>
  );
}
