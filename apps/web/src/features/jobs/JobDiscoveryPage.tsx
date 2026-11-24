import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, Briefcase, MapPin, Search } from "lucide-react";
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
  const base = student ? "/student?section=jobs" : "/jobs";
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
    <div className="space-y-7">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold text-[#007c5a]">
          Verified opportunities
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#17212c] sm:text-4xl">
          {jobId ? "Job details" : "Find your next opportunity"}
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-[#5c6672]">
          Explore published jobs from verified employers. Compare the
          requirements with your experience and career goals.
        </p>
      </div>

      {jobId ? (
        <a className="action-link" href={base}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to jobs
        </a>
      ) : (
        <Card padding="lg">
          <form
            onSubmit={search}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]"
          >
            <div>
              <label
                htmlFor="job-search"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Keywords
              </label>
              <input
                className="field"
                id="job-search"
                name="search"
                enterKeyHint="search"
                placeholder="Title, skills or company"
                value={form.search}
                maxLength={200}
                onChange={(e) => setForm({ ...form, search: e.target.value })}
              />
            </div>
            <div>
              <label
                htmlFor="job-location"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Location
              </label>
              <input
                className="field"
                id="job-location"
                name="location"
                enterKeyHint="search"
                placeholder="City or region"
                value={form.location}
                maxLength={160}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div>
              <label
                htmlFor="job-work-mode"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Work mode
              </label>
              <select
                id="job-work-mode"
                name="workMode"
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

      {busy && (
        <p role="status" className="text-sm font-medium text-[#5c6672]">
          Loading jobs…
        </p>
      )}

      {error && (
        <Card>
          <p role="alert" className="font-medium text-rose-800">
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cde5da] bg-[#edf7f2] px-3 py-1 text-xs font-semibold text-[#006b4e]">
              <Briefcase aria-hidden="true" size={13} />
              {detail.company.name}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              {detail.workMode}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              {detail.employmentType}
            </span>
          </div>
          <h3 className="mt-4 text-3xl font-bold tracking-tight text-[#17212c]">
            {detail.title}
          </h3>
          <p className="mt-3 flex items-center gap-2 text-sm text-[#5c6672]">
            <MapPin aria-hidden="true" size={16} className="text-[#007c5a]" />
            {detail.location || "Location not specified"} · {detail.workMode} ·{" "}
            {detail.employmentType}
          </p>
          <div className="my-7 h-px bg-slate-200/80" />
          <h4 className="text-base font-semibold text-[#17212c]">
            About the role
          </h4>
          <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-slate-700">
            {detail.description}
          </p>
          <h4 className="mt-8 text-base font-semibold text-[#17212c]">
            Skills
          </h4>
          <ul className="mt-3 flex flex-wrap gap-2">
            {detail.skills.map(({ skill, required }) => (
              <li
                key={skill.id}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                  required
                    ? "border-[#bfe0d0] bg-[#eaf6f0] text-[#175740]"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {skill.name}
                {required ? " · Required" : ""}
              </li>
            ))}
          </ul>
          <a href="/student?section=profile" className="action-link mt-8">
            Review my career profile
            <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </Card>
      )}

      {!busy && result && (
        <>
          <p role="status" className="text-sm font-medium text-[#5c6672]">
            {result.meta.total} published{" "}
            {result.meta.total === 1 ? "job" : "jobs"}
          </p>
          {!result.data.length ? (
            <Card>
              <h3 className="text-lg font-semibold text-[#17212c]">
                No jobs match these filters
              </h3>
              <p className="mt-2 text-sm text-[#5c6672]">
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
                <Card
                  key={job.id}
                  as="article"
                  className="flex min-w-0 flex-col transition hover:-translate-y-1 hover:border-[#95cbb8]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#007c5a]">
                      {job.company.name}
                    </p>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {job.workMode}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#17212c]">
                    <a
                      className="transition hover:text-[#007c5a]"
                      href={`${base}${student ? "&" : "?"}jobId=${encodeURIComponent(job.id)}`}
                    >
                      {job.title}
                    </a>
                  </h3>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm text-[#5c6672]">
                    <MapPin aria-hidden="true" size={14} />
                    {job.location || "Location not specified"} · {job.workMode}
                  </p>
                  <p className="mt-4 line-clamp-3 break-words text-sm leading-6 text-[#5c6672]">
                    {job.description}
                  </p>
                  <a
                    className="action-link mt-auto self-start pt-2"
                    style={{ marginTop: "22px" }}
                    href={`${base}${student ? "&" : "?"}jobId=${encodeURIComponent(job.id)}`}
                  >
                    View job
                    <ArrowUpRight aria-hidden="true" size={15} />
                  </a>
                </Card>
              ))}
            </div>
          )}
          <nav
            aria-label="Job pages"
            className="flex flex-wrap items-center gap-4 pt-2"
          >
            <Button
              variant="secondary"
              disabled={query.page <= 1}
              onClick={() => setQuery({ ...query, page: query.page - 1 })}
            >
              Previous
            </Button>
            <span className="text-sm font-medium text-[#5c6672]">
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
