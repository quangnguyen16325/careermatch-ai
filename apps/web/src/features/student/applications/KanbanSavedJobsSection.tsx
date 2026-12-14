import { useEffect, useState } from "react";
import { getSavedJobs, type SavedJobsPage } from "../../jobs/savedJobsApi";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "../../jobs/jobSearchState";

/** Saved Jobs are shown alongside the board, never mapped to an application status. */
export function KanbanSavedJobsSection() {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SavedJobsPage | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const requestKey = `${page}:${attempt}`;
  const loading = loadedKey !== requestKey;
  const error = errorState?.key === requestKey ? errorState.message : "";

  useEffect(() => {
    const controller = new AbortController();
    void getSavedJobs(page, 9, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, response.meta.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErrorState({ key: requestKey, message: cause instanceof Error ? cause.message : "Saved jobs could not be loaded." });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(requestKey);
      });
    return () => controller.abort();
  }, [page, attempt, requestKey]);

  return (
    <section aria-labelledby="kanban-saved-jobs-heading" className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="kanban-saved-jobs-heading" className="font-bold text-slate-950">Saved jobs</h2>
          <p className="text-sm text-slate-600">Saved opportunities are separate from application status.</p>
        </div>
        {result ? <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">{result.meta.total} saved</span> : null}
      </div>
      {loading ? <p role="status" className="text-sm text-slate-600">Loading saved jobs…</p> : null}
      {error ? <div className="flex flex-wrap items-center gap-3" role="alert"><p className="text-sm text-rose-800">{error}</p><button type="button" className="min-h-11 rounded-lg px-3 font-semibold text-rose-900 underline" onClick={() => setAttempt((value) => value + 1)}>Retry</button></div> : null}
      {!loading && !error && result?.data.length === 0 ? <p className="text-sm text-slate-600">No saved jobs yet.</p> : null}
      {result?.data.length ? (
        <>
          <ul className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((job) => (
              <li key={job.id} className="min-w-0 rounded-xl border border-amber-100 bg-white p-3">
                <a className="block truncate font-semibold text-slate-900 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-700" href={jobSearchUrl(true, { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 }, job.id)}>{job.title}</a>
                <p className="mt-1 truncate text-sm text-slate-600">{job.company.name}</p>
              </li>
            ))}
          </ul>
          {result.meta.totalPages > 1 ? (
            <nav aria-label="Saved jobs pagination" className="flex items-center gap-3">
              <button type="button" disabled={loading || page <= 1} className="min-h-11 rounded-lg border px-3 text-sm disabled:opacity-50" onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <span className="text-sm text-slate-600">Page {page} of {result.meta.totalPages}</span>
              <button type="button" disabled={loading || page >= result.meta.totalPages} className="min-h-11 rounded-lg border px-3 text-sm disabled:opacity-50" onClick={() => setPage((value) => value + 1)}>Next</button>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
