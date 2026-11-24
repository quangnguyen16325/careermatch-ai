import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, MapPin, Search } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import {
  publicJobsRequest,
  type JobPage,
  type PublicJob,
} from "./publicJobsApi";
export function JobDiscoveryPage({ student = false }: { student?: boolean }) {
  const params = new URLSearchParams(location.search);
  const jobId = params.get("jobId");
  const base = student ? "/student.html?section=jobs" : "/jobs.html";
  const [form, setForm] = useState({
    search: params.get("search") ?? "",
    location: params.get("location") ?? "",
    workMode: params.get("workMode") ?? "",
  });
  const [query, setQuery] = useState({ ...form, page: 1 });
  const [result, setResult] = useState<JobPage | null>(null),
    [detail, setDetail] = useState<PublicJob | null>(null);
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError("");
    setResult(null);
    setDetail(null);
    const q = new URLSearchParams({ page: String(query.page), pageSize: "9" });
    for (const key of ["search", "location", "workMode"] as const)
      if (query[key].trim()) q.set(key, query[key].trim());
    void (
      jobId
        ? publicJobsRequest<PublicJob>(
            `/${encodeURIComponent(jobId)}`,
            controller.signal,
          ).then((value) => {
            if (!controller.signal.aborted) setDetail(value);
          })
        : publicJobsRequest<JobPage>(`?${q}`, controller.signal).then(
            (value) => {
              if (!controller.signal.aborted) setResult(value);
            },
          )
    )
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "Jobs are unavailable. Please try again.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [query, jobId, attempt]);
  function search(event: FormEvent) {
    event.preventDefault();
    setQuery({ ...form, page: 1 });
  }
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight">
          {jobId ? "Job details" : "Find your next opportunity"}
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-slate-600">
          Explore published jobs from employers. Compare the requirements with
          your experience and career goals.
        </p>
      </div>
      {jobId ? (
        <a className="action-link" href={base}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to jobs
        </a>
      ) : (
        <Card>
          <form
            onSubmit={search}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]"
          >
            <div>
              <label
                htmlFor="job-search"
                className="mb-2 block text-sm font-semibold"
              >
                Keywords
              </label>
              <input
                className="field"
                id="job-search"
                placeholder="Title, skills or company"
                value={form.search}
                maxLength={200}
                onChange={(e) => setForm({ ...form, search: e.target.value })}
              />
            </div>
            <div>
              <label
                htmlFor="job-location"
                className="mb-2 block text-sm font-semibold"
              >
                Location
              </label>
              <input
                className="field"
                id="job-location"
                placeholder="City or region"
                value={form.location}
                maxLength={160}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div>
              <label
                htmlFor="job-work-mode"
                className="mb-2 block text-sm font-semibold"
              >
                Work mode
              </label>
              <select
                id="job-work-mode"
                className="field"
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value })}
              >
                <option value="">All modes</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On site</option>
              </select>
            </div>
            <Button
              className="self-end"
              size="lg"
              type="submit"
              disabled={busy}
              icon={<Search aria-hidden="true" size={18} />}
            >
              Search jobs
            </Button>
          </form>
        </Card>
      )}
      {busy && <p role="status">Loading jobs…</p>}
      {error && (
        <Card>
          <p role="alert" className="text-rose-800">
            {error}
          </p>
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => setAttempt((x) => x + 1)}
          >
            Try again
          </Button>
        </Card>
      )}
      {!busy && detail && (
        <Card padding="lg">
          <p className="font-semibold text-emerald-800">
            {detail.company.name}
          </p>
          <h3 className="mt-3 text-3xl font-semibold">{detail.title}</h3>
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
            <MapPin aria-hidden="true" size={16} />
            {detail.location || "Location not specified"} · {detail.workMode} ·{" "}
            {detail.employmentType}
          </p>
          <h4 className="mt-8 font-semibold">About the role</h4>
          <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-slate-700">
            {detail.description}
          </p>
          <h4 className="mt-8 font-semibold">Skills</h4>
          <ul className="mt-3 flex flex-wrap gap-2">
            {detail.skills.map(({ skill, required }) => (
              <li
                key={skill.id}
                className="rounded-full bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
              >
                {skill.name}
                {required ? " · Required" : ""}
              </li>
            ))}
          </ul>
          <a href="/student.html?section=profile" className="action-link mt-8">
            Review my career profile
          </a>
        </Card>
      )}
      {!busy && result && (
        <>
          <p role="status" className="text-sm text-slate-600">
            {result.meta.total} published{" "}
            {result.meta.total === 1 ? "job" : "jobs"}
          </p>
          {!result.data.length ? (
            <Card>
              <h3 className="font-semibold">No jobs match these filters</h3>
              <p className="mt-2 text-slate-600">
                Try a broader keyword or another location.
              </p>
              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => {
                  setForm({ search: "", location: "", workMode: "" });
                  setQuery({ search: "", location: "", workMode: "", page: 1 });
                }}
              >
                Clear filters
              </Button>
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {result.data.map((job) => (
                <Card key={job.id} className="flex min-w-0 flex-col">
                  <p className="text-sm font-semibold text-emerald-800">
                    {job.company.name}
                  </p>
                  <h3 className="mt-3 text-xl font-semibold">
                    <a
                      className="hover:text-emerald-800 hover:underline"
                      href={`${base}${student ? "&" : "?"}jobId=${encodeURIComponent(job.id)}`}
                    >
                      {job.title}
                    </a>
                  </h3>
                  <p className="mt-3 text-sm text-slate-600">
                    {job.location || "Location not specified"} · {job.workMode}
                  </p>
                  <p className="mt-4 line-clamp-3 break-words text-sm leading-6 text-slate-600">
                    {job.description}
                  </p>
                  <a
                    className="action-link mt-6 self-start"
                    href={`${base}${student ? "&" : "?"}jobId=${encodeURIComponent(job.id)}`}
                  >
                    View job
                  </a>
                </Card>
              ))}
            </div>
          )}
          <nav
            aria-label="Job pages"
            className="flex flex-wrap items-center gap-4"
          >
            <Button
              variant="secondary"
              disabled={query.page <= 1}
              onClick={() => setQuery({ ...query, page: query.page - 1 })}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-600">
              Page {query.page} of {Math.max(1, result.meta.totalPages)}
            </span>
            <Button
              variant="secondary"
              disabled={query.page >= result.meta.totalPages}
              onClick={() => setQuery({ ...query, page: query.page + 1 })}
            >
              Next
            </Button>
          </nav>
        </>
      )}
    </div>
  );
}
