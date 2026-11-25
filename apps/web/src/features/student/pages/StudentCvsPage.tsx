import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CloudUpload,
  FileCheck2,
  FileText,
  FileUp,
  FolderOpen,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { CvAnalysisDashboard } from "../components/analysis/CvAnalysisDashboard";
import {
  deleteMyCv,
  downloadMyCv,
  getMyCvs,
  uploadMyCv,
  type CvListResponse,
  type CvMetadata,
} from "../api";
import { getAnalysis, startAnalysis, validateCvUpload, type CvAnalysis } from "../api/analysisApi";
import { studentError } from "../studentErrors";
import "../student-cv-analysis.css";

type AnalysisJob = { cvId: string; id: string };

function initialJob(): AnalysisJob | null {
  const params = new URLSearchParams(location.search);
  const cvId = params.get("cvId");
  const id = params.get("analysisId");
  const uuid = /^[0-9a-f-]{36}$/i;
  return cvId && id && uuid.test(cvId) && uuid.test(id) ? { cvId, id } : null;
}

function writeJobToUrl(job: AnalysisJob | null) {
  const params = new URLSearchParams(location.search);
  params.set("section", "cvs");
  if (job) {
    params.set("cvId", job.cvId);
    params.set("analysisId", job.id);
  } else {
    params.delete("cvId");
    params.delete("analysisId");
  }
  history.replaceState(null, "", `/student?${params.toString()}`);
}

function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function fileExtension(fileName: string) {
  const extension = fileName.split(".").pop()?.toLocaleUpperCase();
  return extension === "DOCX" ? "DOCX" : "PDF";
}

function DocumentGlyph({ kind }: { kind: string }) {
  return <span className={`cm-analysis-document-glyph cm-analysis-document-glyph--${kind.toLowerCase()}`} aria-hidden="true"><FileText size={20} /><b>{kind}</b></span>;
}

function StudentCvDocument({
  cv,
  busy,
  active,
  deleting,
  onDownload,
  onAnalyze,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  cv: CvMetadata;
  busy: boolean;
  active: boolean;
  deleting: boolean;
  onDownload: () => void;
  onAnalyze: () => void;
  onDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}) {
  const kind = fileExtension(cv.originalName);

  return (
    <li className="cm-analysis-document-row">
      <article className="cm-analysis-document-card">
        <DocumentGlyph kind={kind} />
        <div className="cm-analysis-document-card__main">
          <div className="cm-analysis-document-card__heading">
            <h3 title={cv.originalName}>{cv.originalName}</h3>
            <span className="cm-analysis-uploaded-badge"><CheckCircle2 size={13} aria-hidden="true" /> Private</span>
          </div>
          <div className="cm-analysis-document-meta">
            <span>{kind}</span><span aria-hidden="true">·</span><span>{fileSize(cv.sizeBytes)}</span>
            <span className="cm-analysis-document-meta__date"><CalendarDays size={13} aria-hidden="true" />{uploadDate(cv.createdAt)}</span>
          </div>
          <div className="cm-analysis-document-actions">
            <Button variant="secondary" size="sm" disabled={busy} onClick={onDownload}><ArrowDownToLine size={14} aria-hidden="true" /> Download</Button>
            <Button size="sm" disabled={busy || active} onClick={onAnalyze}><Sparkles size={14} aria-hidden="true" /> Analyze CV</Button>
            <Button variant="ghost" size="sm" className="cm-analysis-delete-button" disabled={busy || active} onClick={onDelete} aria-label={`Delete ${cv.originalName}`}><Trash2 size={14} aria-hidden="true" /><span>Delete</span></Button>
          </div>
        </div>
      </article>
      {deleting && (
        <div className="cm-analysis-delete-confirm" role="alertdialog" aria-labelledby={`delete-${cv.id}-title`} aria-describedby={`delete-${cv.id}-description`}>
          <span className="cm-analysis-delete-confirm__icon"><AlertCircle size={18} aria-hidden="true" /></span>
          <div><h4 id={`delete-${cv.id}-title`}>Delete this CV?</h4><p id={`delete-${cv.id}-description`}>The file and its analysis history will no longer be available.</p></div>
          <div className="cm-analysis-delete-confirm__actions"><Button size="sm" variant="secondary" disabled={busy} onClick={onCancelDelete}>Keep CV</Button><Button size="sm" variant="danger" disabled={busy} onClick={onConfirmDelete}>{busy ? "Deleting…" : "Confirm delete"}</Button></div>
        </div>
      )}
    </li>
  );
}

function UploadSkeleton() {
  return <div className="cm-analysis-library-skeleton" role="status" aria-label="Loading CV documents"><span /><span /><span /></div>;
}

export function StudentCvsPage() {
  const [list, setList] = useState<CvListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [listAttempt, setListAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [consent, setConsent] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [job, setJob] = useState<AnalysisJob | null>(initialJob);
  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(Boolean(initialJob()));
  const [analysisError, setAnalysisError] = useState("");
  const [pollAttempt, setPollAttempt] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const actionLock = useRef(false);
  const currentCvIsActive = Boolean(job && analysis && ["QUEUED", "PROCESSING"].includes(analysis.status));

  useEffect(() => {
    let current = true;
    getMyCvs(page, 10).then((result) => {
      if (current) {
        setList(result);
        setError("");
      }
    }).catch((cause: unknown) => {
      if (current) setError(studentError(cause));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [page, listAttempt]);

  useEffect(() => {
    if (!job) return;
    const activeJob = job;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let consecutivePolls = 0;
    async function pollAnalysis() {
      try {
        const result = await getAnalysis(activeJob.cvId, activeJob.id, controller.signal);
        if (controller.signal.aborted) return;
        setAnalysis(result);
        setAnalysisError("");
        setAnalysisLoading(false);
        if (result.status === "QUEUED" || result.status === "PROCESSING") {
          consecutivePolls += 1;
          if (consecutivePolls < 90) timer = setTimeout(() => void pollAnalysis(), 2500);
          else setAnalysisError("This analysis is still active. Refresh its status before deciding what to do next.");
        }
      } catch (cause: unknown) {
        if (!controller.signal.aborted) {
          setAnalysisError(studentError(cause));
          setAnalysisLoading(false);
        }
      }
    }

    void pollAnalysis();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [job, pollAttempt]);

  async function performAction(work: () => Promise<void>) {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (cause: unknown) {
      setError(studentError(cause));
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  function refreshList() {
    setError("");
    setLoading(true);
    setListAttempt((attempt) => attempt + 1);
  }

  function changePage(nextPage: number) {
    setLoading(true);
    setPage(nextPage);
  }

  function refreshAnalysis() {
    setAnalysisError("");
    setAnalysisLoading(true);
    setPollAttempt((attempt) => attempt + 1);
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setError("");
    setNotice("");
  }

  function dropFile(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const selected = event.dataTransfer.files.item(0);
    if (selected) {
      setFile(selected);
      setError("");
      setNotice("");
    }
  }

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError("Choose a CV to upload.");
      return;
    }
    const validation = validateCvUpload(file);
    if (validation) {
      setError(validation);
      return;
    }
    void performAction(async () => {
      await uploadMyCv(file);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setNotice("CV uploaded to your private workspace.");
      setPage(1);
      refreshList();
    });
  }

  function beginAnalysis(cv: CvMetadata) {
    void performAction(async () => {
      const result = await startAnalysis(cv.id, consent);
      const nextJob = { cvId: cv.id, id: result.id };
      setAnalysis(result);
      setAnalysisError("");
      setAnalysisLoading(false);
      setJob(nextJob);
      writeJobToUrl(nextJob);
    });
  }

  function retryAnalysis() {
    const cv = list?.items.find((item) => item.id === job?.cvId);
    if (cv) beginAnalysis(cv);
    else setAnalysisError("This CV is no longer in the current list. Refresh your documents before starting a new analysis.");
  }

  function removeCv(cv: CvMetadata) {
    void performAction(async () => {
      await deleteMyCv(cv.id);
      setDeleteId(null);
      setNotice("CV and its analysis history were deleted.");
      if (job?.cvId === cv.id) {
        setJob(null);
        setAnalysis(null);
        setAnalysisError("");
        setAnalysisLoading(false);
        writeJobToUrl(null);
      }
      const nextPage = list?.items.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      setLoading(true);
      setListAttempt((attempt) => attempt + 1);
    });
  }

  function downloadCv(cv: CvMetadata) {
    void performAction(async () => {
      const blob = await downloadMyCv(cv.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = cv.originalName;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  const validationMessage = file ? validateCvUpload(file) : null;
  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <main className="cm-analysis-page">
      <header className="cm-analysis-page-header">
        <div className="cm-analysis-page-header__copy">
          <p className="cm-analysis-overline">Career workspace <span aria-hidden="true">/</span> Documents</p>
          <h1>My CVs</h1>
          <p>Keep your experience together, then review evidence from each analysis when it is ready.</p>
        </div>
        <span className="cm-analysis-private-pill"><LockKeyhole size={15} aria-hidden="true" />Private Student workspace</span>
      </header>

      <section className="cm-analysis-privacy-banner" aria-label="CV privacy information">
        <span className="cm-analysis-privacy-banner__icon"><ShieldCheck size={19} aria-hidden="true" /></span>
        <p><strong>You stay in control.</strong> CVs are private to your account. External AI processing only happens when you explicitly opt in for that analysis.</p>
        <span className="cm-analysis-privacy-banner__formats">PDF <span aria-hidden="true">·</span> DOCX <span aria-hidden="true">·</span> 10 MiB max</span>
      </section>

      <Card as="section" padding="lg" className="cm-analysis-upload-card" aria-labelledby="cv-upload-title">
        <header className="cm-analysis-section-heading">
          <span className="cm-analysis-section-heading__icon"><CloudUpload size={19} aria-hidden="true" /></span>
          <div><p className="cm-analysis-overline">Private document storage</p><h2 id="cv-upload-title">Upload a CV</h2><p>Add a readable PDF or DOCX file to your document library.</p></div>
        </header>
        <form className="cm-analysis-upload-form" onSubmit={submitUpload}>
              <div
                className={`cm-analysis-dropzone${file ? " cm-analysis-dropzone--selected" : ""}${validationMessage ? " cm-analysis-dropzone--invalid" : ""}${dragging ? " cm-analysis-dropzone--dragging" : ""}`}
                role="group"
                aria-label="CV upload drop zone"
                onDragEnter={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
                onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
                onDrop={dropFile}
              >
            <input ref={fileInput} id="cv-file" type="file" aria-label="CV document" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} onChange={selectFile} className="cm-analysis-file-input" />
            {!file ? (
              <div className="cm-analysis-dropzone__empty">
                <span><FileUp size={22} aria-hidden="true" /></span>
                <div><strong>Choose a document from your device</strong><p>PDF or DOCX, up to 10 MiB</p></div>
                <label className="cm-analysis-browse-button" htmlFor="cv-file"><FolderOpen size={15} aria-hidden="true" /> Browse files</label>
              </div>
            ) : (
              <div className="cm-analysis-selected-file">
                <DocumentGlyph kind={fileExtension(file.name)} />
                <div><strong title={file.name}>{file.name}</strong><p>{fileSize(file.size)} · {validationMessage ?? "Ready to upload"}</p></div>
                <label className="cm-analysis-replace-file" htmlFor="cv-file">Replace</label>
                <button type="button" className="cm-analysis-remove-file" aria-label="Remove selected CV" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }}><X size={17} aria-hidden="true" /></button>
              </div>
            )}
          </div>
          {validationMessage && <p className="cm-analysis-validation" role="alert">{validationMessage}</p>}
          <div className="cm-analysis-upload-actions">
            <label className="cm-analysis-consent">
              <input type="checkbox" checked={consent} disabled={busy} onChange={(event) => setConsent(event.target.checked)} />
              <span className="cm-analysis-consent__mark"><CheckCircle2 size={14} aria-hidden="true" /></span>
              <span><strong>Allow external AI processing for a new analysis</strong><span>This choice accompanies each new request; it is not saved as standing consent. Leave unchecked for the configured local provider.</span></span>
            </label>
            <Button type="submit" size="lg" disabled={!file || busy || Boolean(validationMessage)}><CloudUpload size={17} aria-hidden="true" />{busy ? "Working…" : "Upload CV"}</Button>
          </div>
        </form>
      </Card>

      {error && <div className="cm-analysis-page-alert cm-analysis-page-alert--error" role="alert"><AlertCircle size={17} aria-hidden="true" /><p>{error}</p><button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={16} aria-hidden="true" /></button></div>}
      {notice && <div className="cm-analysis-page-alert cm-analysis-page-alert--success" role="status"><BadgeCheck size={17} aria-hidden="true" /><p>{notice}</p><button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={16} aria-hidden="true" /></button></div>}

      <Card as="section" padding="lg" className="cm-analysis-library" aria-labelledby="cv-library-title">
        <header className="cm-analysis-library__header">
          <div className="cm-analysis-library__heading"><span className="cm-analysis-section-heading__icon"><FileCheck2 size={19} aria-hidden="true" /></span><div><p className="cm-analysis-overline">Your documents</p><h2 id="cv-library-title">CV library <span>{list?.total ?? "—"}</span></h2></div></div>
          <Button variant="secondary" size="sm" disabled={busy || loading} onClick={refreshList}><RotateCcw size={14} aria-hidden="true" /> Refresh list</Button>
        </header>

        <div className="cm-analysis-library__body" aria-busy={loading}>
          {loading ? <UploadSkeleton /> : error && !list ? (
            <div className="cm-analysis-library-error" role="alert"><span><AlertCircle size={19} aria-hidden="true" /></span><div><h3>Documents could not be loaded</h3><p>{error}</p><Button size="sm" variant="secondary" onClick={refreshList}><RotateCcw size={14} aria-hidden="true" /> Try again</Button></div></div>
          ) : list?.items.length ? (
            <>
              <div className="cm-analysis-library-summary"><span>{list.total} {list.total === 1 ? "document" : "documents"}</span><span><ShieldCheck size={14} aria-hidden="true" /> Private to your account</span></div>
              <ul className="cm-analysis-document-list">
                {list.items.map((cv) => <StudentCvDocument key={cv.id} cv={cv} busy={busy} active={currentCvIsActive && job?.cvId === cv.id} deleting={deleteId === cv.id} onDownload={() => downloadCv(cv)} onAnalyze={() => beginAnalysis(cv)} onDelete={() => setDeleteId(cv.id)} onConfirmDelete={() => removeCv(cv)} onCancelDelete={() => setDeleteId(null)} />)}
              </ul>
              {list.total > list.pageSize && <nav className="cm-analysis-pagination" aria-label="CV pages"><span>Page {page} of {totalPages}</span><div><Button size="sm" variant="secondary" aria-label="Previous CV page" disabled={page <= 1 || busy} onClick={() => changePage(page - 1)}><ArrowLeft size={14} aria-hidden="true" /> Previous</Button><Button size="sm" variant="secondary" aria-label="Next CV page" disabled={page >= totalPages || busy} onClick={() => changePage(page + 1)}>Next <ArrowRight size={14} aria-hidden="true" /></Button></div></nav>}
            </>
          ) : list ? (
            <div className="cm-analysis-library-empty"><span><FileText size={23} aria-hidden="true" /></span><p className="cm-analysis-overline">A fresh start</p><h3>No CVs in your library yet</h3><p>Upload a CV above. It will stay private until you choose to download, delete, or analyze it.</p></div>
          ) : null}
        </div>
      </Card>

      {job && <CvAnalysisDashboard analysis={analysis} loading={analysisLoading} error={analysisError} onRefresh={refreshAnalysis} onRetryAnalysis={retryAnalysis} />}
    </main>
  );
}
