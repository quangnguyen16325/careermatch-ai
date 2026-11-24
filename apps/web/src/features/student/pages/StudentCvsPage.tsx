import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import {
  deleteMyCv,
  downloadMyCv,
  getMyCvs,
  uploadMyCv,
  type CvListResponse,
  type CvMetadata,
} from "../api";
import {
  getAnalysis,
  startAnalysis,
  validateCvUpload,
  type CvAnalysis,
} from "../api/analysisApi";
import { studentError } from "../studentErrors";
function initialJob() {
  const p = new URLSearchParams(location.search),
    cvId = p.get("cvId"),
    id = p.get("analysisId");
  return cvId &&
    id &&
    /^[0-9a-f-]{36}$/i.test(cvId) &&
    /^[0-9a-f-]{36}$/i.test(id)
    ? { cvId, id }
    : null;
}
export function StudentCvsPage() {
  const [list, setList] = useState<CvListResponse | null>(null);
  const [page, setPage] = useState(1),
    [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false),
    [file, setFile] = useState<File | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [job, setJob] = useState(initialJob),
    [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [pollAttempt, setPollAttempt] = useState(0),
    [pollError, setPollError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null),
    lock = useRef(false);
  const active =
    !!job &&
    (!analysis ||
      analysis.status === "QUEUED" ||
      analysis.status === "PROCESSING") &&
    !pollError;
  useEffect(() => {
    let current = true;
    setLoading(true);
    void getMyCvs(page, 10)
      .then((result) => {
        if (current) setList(result);
      })
      .catch((e) => {
        if (current) setError(studentError(e));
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
    let timer: ReturnType<typeof setTimeout> | undefined,
      tries = 0;
    setPollError("");
    setAnalysis(null);
    async function poll() {
      try {
        const result = await getAnalysis(job!.cvId, job!.id, controller.signal);
        if (controller.signal.aborted) return;
        setAnalysis(result);
        if (result.status === "QUEUED" || result.status === "PROCESSING") {
          if (++tries >= 60)
            setPollError(
              "Analysis is taking longer than expected. Refresh its status below; a new analysis has not been started.",
            );
          else timer = setTimeout(() => void poll(), 2000);
        }
      } catch (e) {
        if (!controller.signal.aborted) setPollError(studentError(e));
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [job, pollAttempt]);
  async function action(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      setError(studentError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function refresh() {
    setError("");
    setAttempt((x) => x + 1);
  }
  function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a CV to upload.");
      return;
    }
    const invalid = validateCvUpload(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    void action(async () => {
      await uploadMyCv(file);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setMessage("CV uploaded.");
      setPage(1);
      refresh();
    });
  }
  function analyze(cv: CvMetadata) {
    void action(async () => {
      const result = await startAnalysis(cv.id, consent);
      setAnalysis(result);
      setJob({ cvId: cv.id, id: result.id });
      const params = new URLSearchParams({
        section: "cvs",
        cvId: cv.id,
        analysisId: result.id,
      });
      history.replaceState(null, "", `/student.html?${params}`);
    });
  }
  function remove(cv: CvMetadata) {
    void action(async () => {
      await deleteMyCv(cv.id);
      setConfirmDelete(null);
      setMessage("CV deleted.");
      if (job?.cvId === cv.id) {
        setJob(null);
        setAnalysis(null);
        setPollError("");
        history.replaceState(null, "", "/student.html?section=cvs");
      }
      if (list?.items.length === 1 && page > 1) setPage(page - 1);
      else refresh();
    });
  }
  return (
    <div className="space-y-6">
      <Card padding="lg">
        <h2 className="text-2xl font-semibold">My CVs</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Upload a readable PDF or DOCX, up to 10 MiB. Your files are private to
          your account.
        </p>
        <form onSubmit={upload} className="mt-5 flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            <label htmlFor="cv-file" className="mb-2 block font-semibold">
              CV document
            </label>
            <input
              className="field max-w-full cursor-pointer py-3"
              id="cv-file"
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={busy}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Working…" : "Upload CV"}
          </Button>
        </form>
        <label className="mt-6 flex items-start gap-3 text-sm leading-6 text-slate-700">
          <input
            className="mt-1 size-5 shrink-0"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            disabled={busy}
          />
          <span>
            I allow this CV text to be sent to the configured external AI
            provider for analysis. Leave unchecked for local analysis. Extracted
            suggestions are not saved to my profile automatically.
          </span>
        </label>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800"
          >
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mt-4 text-emerald-800">
            {message}
          </p>
        )}
        <div className="mt-6 flex items-center justify-between gap-4">
          <h3 className="font-semibold">Uploaded documents</h3>
          <Button
            variant="secondary"
            disabled={busy || loading}
            onClick={refresh}
          >
            Refresh CV list
          </Button>
        </div>
        {loading ? (
          <p role="status" className="mt-5">
            Loading CVs…
          </p>
        ) : list?.items.length ? (
          <ul className="mt-4 divide-y divide-slate-200">
            {list.items.map((cv) => (
              <li key={cv.id} className="py-5">
                <div className="flex flex-wrap justify-between gap-4">
                  <div className="min-w-0">
                    <p className="break-all font-semibold">{cv.originalName}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {Math.ceil(cv.sizeBytes / 1024)} KiB ·{" "}
                      {new Date(cv.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        void action(async () => {
                          const blob = await downloadMyCv(cv.id);
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = cv.originalName;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        })
                      }
                    >
                      Download
                    </Button>
                    <Button
                      disabled={busy || active}
                      onClick={() => analyze(cv)}
                    >
                      Analyze CV
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setConfirmDelete(cv.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                {confirmDelete === cv.id && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
                    <p className="text-sm text-rose-900">
                      Delete this CV? Its analyses will no longer be available.
                    </p>
                    <div className="mt-3 flex gap-3">
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => remove(cv)}
                      >
                        Confirm delete
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => setConfirmDelete(null)}
                      >
                        Keep CV
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          list && (
            <p className="mt-5 rounded-xl bg-slate-50 p-5 text-slate-600">
              No CVs yet. Upload your first CV to start an analysis.
            </p>
          )
        )}
        {list && (
          <nav
            aria-label="CV pages"
            className="mt-5 flex flex-wrap items-center gap-3"
          >
            <Button
              variant="secondary"
              disabled={page <= 1 || loading || busy}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-600">
              Page {page} · {list.total} CVs
            </span>
            <Button
              variant="secondary"
              disabled={page * list.pageSize >= list.total || loading || busy}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </Card>
      {job && (
        <Card padding="lg">
          <h2 className="text-xl font-semibold">CV analysis</h2>
          <p role="status" aria-live="polite" className="mt-3 font-medium">
            {analysis
              ? analysis.status === "COMPLETED"
                ? "Analysis completed"
                : analysis.status === "FAILED"
                  ? "Analysis failed"
                  : analysis.status === "PROCESSING"
                    ? "Analyzing your CV…"
                    : "Analysis queued…"
              : "Checking analysis status…"}
          </p>
          {analysis && (
            <p className="mt-2 text-sm text-slate-600">
              Provider: {analysis.provider} · Model:{" "}
              {analysis.modelVersion ?? analysis.model}
              {analysis.provider === "mock"
                ? " · Local mock output; this does not measure live AI quality."
                : ""}
            </p>
          )}
          {pollError && (
            <p role="alert" className="mt-4 text-amber-900">
              {pollError}
            </p>
          )}
          {analysis?.status === "FAILED" && (
            <p role="alert" className="mt-4 text-rose-800">
              The document could not be analyzed ({analysis.errorCode}). Try a
              readable text-based PDF or DOCX, or try again when the AI service
              is available.
            </p>
          )}
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => setPollAttempt((x) => x + 1)}
          >
            Refresh analysis status
          </Button>
          {analysis?.status === "COMPLETED" && analysis.result && (
            <div className="mt-6 space-y-5">
              <p className="text-sm text-slate-600">
                Review these suggestions before using them. Your confirmed
                skills and profile have not changed.
              </p>
              <h3 className="font-semibold">Extracted skills</h3>
              {analysis.result.skills.length ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {analysis.result.skills.map((skill, index) => (
                    <li
                      key={`${skill.name}-${index}`}
                      className="min-w-0 rounded-xl border border-slate-200 p-4"
                    >
                      <p className="font-semibold">
                        {skill.name}{" "}
                        <span className="text-sm font-normal text-slate-600">
                          {Math.round(skill.confidence * 100)}% confidence
                        </span>
                      </p>
                      <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                        {skill.evidence}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No supported skills were found in this document.</p>
              )}
              {(
                ["education", "experience", "projects", "certificates"] as const
              ).map((section) =>
                analysis.result![section]?.length ? (
                  <section key={section}>
                    <h3 className="font-semibold capitalize">{section}</h3>
                    <ul className="mt-2 list-inside list-disc space-y-2 text-sm leading-6 text-slate-700">
                      {analysis.result![section].map((text, index) => (
                        <li className="break-words" key={index}>
                          {text}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null,
              )}
              {analysis.result.careerGoal && (
                <p className="text-sm text-slate-700">
                  Career goal: {analysis.result.careerGoal}
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
