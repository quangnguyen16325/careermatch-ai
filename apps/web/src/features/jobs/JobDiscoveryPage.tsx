import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Buildings,
  Compass,
  MagnifyingGlass,
  MapPin,
  Users,
} from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useI18n } from "../../shared/i18n";
import {
  CompanyAvatar,
  CompanyVerifiedBadge,
} from "../companies/CompanyBrandElements";
import { CompanyProfileView } from "../companies/CompanyProfileView";
import { companyProfileUrl } from "../companies/publicCompanyApi";
import {
  publicJobsRequest,
  publicJobFiltersRequest,
  type JobPage,
  type PublicJob,
  type PublicJobFilters,
} from "./publicJobsApi";
import {
  EMPTY_JOB_SEARCH_FILTERS,
  JOB_WORK_MODES,
  jobSearchUrl,
  normalizeJobSearch,
  parseJobSearch,
  sameJobSearch,
  toJobSearchParams,
  type JobSearchFilters,
} from "./jobSearchState";
import { SavedJobButton } from "./SavedJobButton";
import { StudentJobApplicationAction } from "../student/applications/StudentJobApplicationAction";

export function JobDiscoveryPage({ student = false }: { student?: boolean }) {
  const { tx } = useI18n();
  const [jobId, setJobId] = useState(() => new URLSearchParams(location.search).get("jobId"));
  const [companyId, setCompanyId] = useState(() => new URLSearchParams(location.search).get("companyId"));
  const [form, setForm] = useState<JobSearchFilters>(() => parseJobSearch(location.search));
  const [query, setQuery] = useState(() => parseJobSearch(location.search));
  const [result, setResult] = useState<JobPage | null>(null),
    [detail, setDetail] = useState<PublicJob | null>(null);
  const [completedRequestKey, setCompletedRequestKey] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [filterOptions, setFilterOptions] = useState<PublicJobFilters>({ categories: [], skills: [] });
  const [filterOptionsResolvedAttempt, setFilterOptionsResolvedAttempt] = useState(-1);
  const [filterOptionsError, setFilterOptionsError] = useState("");
  const [filterOptionsAttempt, setFilterOptionsAttempt] = useState(0);
  const filterOptionsBusy = filterOptionsResolvedAttempt !== filterOptionsAttempt;
  const requestKey = `${student ? "student" : "public"}:${companyId ? `company:${companyId}` : jobId ?? "list"}:${attempt}:${toJobSearchParams(query).toString()}`;
  const busy = !companyId && completedRequestKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    void publicJobFiltersRequest(controller.signal)
      .then((options) => {
        if (current) setFilterOptions(options);
      })
      .catch((cause: unknown) => {
        if (current && !controller.signal.aborted)
          setFilterOptionsError(cause instanceof Error ? cause.message : "Job filters could not be loaded.");
      })
      .finally(() => {
        if (current) setFilterOptionsResolvedAttempt(filterOptionsAttempt);
      });
    return () => {
      current = false;
      controller.abort();
    };
  }, [filterOptionsAttempt]);

  useEffect(() => {
    if (companyId) return;
    const controller = new AbortController();
    const q = toJobSearchParams(query);
    void (
      jobId
        ? publicJobsRequest<PublicJob>(
            `/${encodeURIComponent(jobId)}`,
            controller.signal,
          ).then((value) => {
            if (!controller.signal.aborted) setDetail(value);
          })
        : publicJobsRequest<JobPage>(`?${q.toString()}`, controller.signal).then(
            (value) => {
              if (controller.signal.aborted) return;
              const lastPage = Math.max(1, value.meta.totalPages);
              if (query.page > lastPage) {
                const safeQuery = { ...query, page: lastPage };
                setQuery(safeQuery);
                setForm(safeQuery);
                history.replaceState(null, "", jobSearchUrl(student, safeQuery));
                return;
              }
              setResult(value);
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
        if (!controller.signal.aborted) setCompletedRequestKey(requestKey);
      });
    return () => controller.abort();
  }, [query, jobId, companyId, attempt, student, requestKey]);

  useEffect(() => {
    function restoreFromUrl() {
      const params = new URLSearchParams(location.search);
      const restored = parseJobSearch(location.search);
      setJobId(params.get("jobId"));
      setCompanyId(params.get("companyId"));
      setForm(restored);
      setQuery(restored);
      setDetail(null);
      setError("");
    }
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, []);

  function openCompany(nextCompanyId: string) {
    const url = companyProfileUrl(nextCompanyId, student);
    history.pushState(null, "", url);
    setJobId(null);
    setDetail(null);
    setError("");
    setCompanyId(nextCompanyId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openJob(nextJobId: string) {
    const url = jobSearchUrl(student, query, nextJobId);
    history.pushState(null, "", url);
    setCompanyId(null);
    setError("");
    setJobId(nextJobId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function search(event: FormEvent) {
    event.preventDefault();
    applyFilters(form);
  }

  function applyFilters(nextFilters: JobSearchFilters) {
    const next = normalizeJobSearch(nextFilters, 1);
    setForm(next);
    if (sameJobSearch(query, next)) return;
    setError("");
    setQuery(next);
    history.pushState(null, "", jobSearchUrl(student, next));
  }

  function goToPage(nextPage: number) {
    if (!result || busy || nextPage < 1 || nextPage > result.meta.totalPages || nextPage === query.page) return;
    const next = { ...query, page: nextPage };
    setQuery(next);
    history.pushState(null, "", jobSearchUrl(student, next));
  }

  function retryFilters() {
    setFilterOptionsError("");
    setFilterOptionsAttempt((value) => value + 1);
  }

  function retryJobs() {
    setError("");
    setAttempt((value) => value + 1);
  }

  const appliedFilters = useMemo(() => {
    const active: string[] = [];
    if (query.search) active.push(`Keyword: ${query.search}`);
    if (query.location) active.push(`Location: ${query.location}`);
    if (query.workMode) active.push(`Work mode: ${query.workMode}`);
    const category = filterOptions.categories.find((item) => item.id === query.categoryId);
    if (category) active.push(`Category: ${category.name}`);
    for (const skillId of query.skillIds) {
      const skill = filterOptions.skills.find((item) => item.id === skillId);
      if (skill) active.push(`Skill: ${skill.name}`);
    }
    return active;
  }, [filterOptions, query]);

  function listHref(job?: PublicJob) {
    return jobSearchUrl(student, query, job?.id);
  }

  if (companyId) {
    return (
      <CompanyProfileView
        companyId={companyId}
        student={student}
        backHref={jobSearchUrl(student, query)}
        onOpenJob={openJob}
      />
    );
  }

  return (
    <div className="space-y-7">
      <div className="max-w-3xl">
        <p className="cm-badge cm-badge--info text-[11px] uppercase tracking-[0.12em]">
          <Compass size={13} weight="duotone" aria-hidden="true" />
          {tx("Verified opportunities", "Cơ hội đã xác minh")}
        </p>
        <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)] sm:text-4xl">
          {jobId
            ? tx("Job details", "Chi tiết công việc")
            : tx("Find your next opportunity", "Tìm kiếm cơ hội tiếp theo")}
        </h2>
        <p className="mt-2.5 max-w-2xl leading-7 text-[var(--cm-muted)]">
          {tx(
            "Explore published jobs from verified employers. Compare the requirements with your experience and career goals.",
            "Khám phá các vị trí tuyển dụng từ doanh nghiệp đã xác minh. Đối chiếu yêu cầu với kỹ năng và mục tiêu nghề nghiệp của bạn.",
          )}
        </p>
      </div>

      {jobId ? (
        <a className="action-link" href={jobSearchUrl(student, query)}>
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          {tx("Back to jobs", "Quay lại danh sách việc làm")}
        </a>
      ) : (
        <Card padding="lg">
          <form
            onSubmit={search}
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            <div className="min-w-0">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="job-search" className="text-sm font-semibold text-[var(--cm-ink-secondary)]">{tx("Keywords", "Từ khóa")}</label>
                {form.search && <button type="button" className="text-xs font-semibold text-[var(--cm-accent)] hover:underline" onClick={() => applyFilters({ ...form, search: "" })}>{tx("Clear keyword", "Xóa từ khóa")}</button>}
              </div>
              <input
                className="field"
                id="job-search"
                name="search"
                type="search"
                enterKeyHint="search"
                placeholder={tx("Title, description or company", "Chức danh, mô tả hoặc tên công ty")}
                value={form.search}
                maxLength={200}
                onChange={(e) => setForm((current) => ({ ...current, search: e.target.value }))}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="job-location" className="mb-2 block text-sm font-semibold text-[var(--cm-ink-secondary)]">{tx("Location", "Địa điểm")}</label>
              <input
                className="field"
                id="job-location"
                name="location"
                enterKeyHint="search"
                placeholder={tx("City or region", "Thành phố hoặc khu vực")}
                value={form.location}
                maxLength={160}
                onChange={(e) => setForm((current) => ({ ...current, location: e.target.value }))}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="job-work-mode" className="mb-2 block text-sm font-semibold text-[var(--cm-ink-secondary)]">{tx("Work mode", "Hình thức làm việc")}</label>
              <select
                id="job-work-mode"
                name="workMode"
                className="field"
                value={form.workMode}
                onChange={(event) => { const workMode = event.currentTarget.value as JobSearchFilters["workMode"]; setForm((current) => ({ ...current, workMode })); }}
              >
                <option value="">{tx("All modes", "Tất cả hình thức")}</option>
                {JOB_WORK_MODES.map((mode) => <option key={mode} value={mode}>{mode === "ONSITE" ? tx("On site", "Tại văn phòng") : mode === "REMOTE" ? tx("Remote", "Làm việc từ xa") : tx("Hybrid", "Linh hoạt (Hybrid)")}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="job-category" className="mb-2 block text-sm font-semibold text-[var(--cm-ink-secondary)]">{tx("Career category", "Ngành nghề")}</label>
              <select id="job-category" name="categoryId" className="field" value={form.categoryId} disabled={filterOptionsBusy || Boolean(filterOptionsError)} onChange={(event) => { const categoryId = event.currentTarget.value; setForm((current) => ({ ...current, categoryId })); }}>
                <option value="">{tx("All categories", "Tất cả ngành nghề")}</option>
                {filterOptions.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="job-skills" className="mb-2 block text-sm font-semibold text-[var(--cm-ink-secondary)]">{tx("Skills", "Kỹ năng")}</label>
              <select id="job-skills" name="skillIds" className="field min-h-28" multiple size={4} value={form.skillIds} disabled={filterOptionsBusy || Boolean(filterOptionsError)} onChange={(event) => { const skillIds = Array.from(event.currentTarget.selectedOptions, (option) => option.value); setForm((current) => ({ ...current, skillIds })); }}>
                {filterOptions.skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
              </select>
              <p className="mt-1 text-xs text-[var(--cm-subtle)]">{tx("Choose one or more skills.", "Chọn một hoặc nhiều kỹ năng.")}</p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Button className="flex-1" size="lg" type="submit" disabled={busy} icon={<MagnifyingGlass aria-hidden="true" size={18} weight="bold" />}>{tx("Search jobs", "Tìm việc làm")}</Button>
              {appliedFilters.length > 0 && <Button className="flex-1" variant="secondary" size="lg" type="button" disabled={busy} onClick={() => applyFilters(EMPTY_JOB_SEARCH_FILTERS)}>{tx("Clear all filters", "Xóa bộ lọc")}</Button>}
            </div>
          </form>
          {filterOptionsError && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert"><p>{filterOptionsError}</p><Button size="sm" variant="secondary" onClick={retryFilters}>Retry filters</Button></div>}
          {appliedFilters.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Applied job filters">{appliedFilters.map((filter, index) => <span key={`${index}-${filter}`} className="rounded-full border border-[#cde5da] bg-[#edf7f2] px-3 py-1 text-xs font-medium text-[#175740]">{filter}</span>)}</div>}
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
            onClick={retryJobs}
          >
            Try again
          </Button>
        </Card>
      )}

      {!busy && detail && (
        <div className="space-y-6">
          <Card padding="lg">
            <div className="flex flex-wrap items-center gap-2">
              {detail.company.id ? (
                <a
                  href={companyProfileUrl(detail.company.id, student)}
                  onClick={(e) => {
                    e.preventDefault();
                    openCompany(detail.company.id!);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#cde5da] bg-[#edf7f2] py-1 pl-1.5 pr-3 text-xs font-semibold text-[#006b4e] transition hover:border-[#007c5a] hover:bg-[#dff2e9]"
                >
                  <CompanyAvatar
                    name={detail.company.name}
                    logoUrl={detail.company.logoUrl}
                    size="xs"
                  />
                  <span>{detail.company.name}</span>
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cde5da] bg-[#edf7f2] px-3 py-1 text-xs font-semibold text-[#006b4e]">
                  <Briefcase aria-hidden="true" size={13} />
                  {detail.company.name}
                </span>
              )}
              <CompanyVerifiedBadge status={detail.company.verificationStatus} compact />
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
            {student && (
              <div className="mt-5 space-y-3">
                <SavedJobButton key={detail.id} jobId={detail.id} />
                <StudentJobApplicationAction
                  jobId={detail.id}
                  jobTitle={detail.title}
                />
              </div>
            )}
          </Card>

          {/* Company Spotlight Card */}
          <Card padding="lg" className="border-emerald-100/90 bg-gradient-to-br from-white to-emerald-50/35">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <CompanyAvatar
                  name={detail.company.name}
                  logoUrl={detail.company.logoUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-lg font-bold tracking-tight text-slate-950">
                      {detail.company.name}
                    </h4>
                    <CompanyVerifiedBadge status={detail.company.verificationStatus} compact />
                  </div>
                  {detail.company.tagline && (
                    <p className="mt-0.5 text-sm font-medium text-slate-600">
                      {detail.company.tagline}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
                    {detail.company.industry && (
                      <span className="inline-flex items-center gap-1">
                        <Buildings aria-hidden="true" size={14} weight="duotone" className="text-emerald-600" />
                        {detail.company.industry}
                      </span>
                    )}
                    {detail.company.companySize && (
                      <span className="inline-flex items-center gap-1">
                        <Users aria-hidden="true" size={13} className="text-emerald-700" />
                        {detail.company.companySize} employees
                      </span>
                    )}
                    {detail.company.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin aria-hidden="true" size={13} className="text-emerald-700" />
                        {detail.company.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {detail.company.id && (
                <a
                  href={companyProfileUrl(detail.company.id, student)}
                  onClick={(e) => {
                    e.preventDefault();
                    openCompany(detail.company.id!);
                  }}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-800 shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50"
                >
                  View company profile
                  <ArrowUpRight aria-hidden="true" size={15} />
                </a>
              )}
            </div>
            {detail.company.description && (
              <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">
                {detail.company.description}
              </p>
            )}
          </Card>
        </div>
      )}

      {!busy && !error && !jobId && result && (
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
              <Button className="mt-4" variant="secondary" onClick={() => applyFilters(EMPTY_JOB_SEARCH_FILTERS)}>Clear filters</Button>
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {result.data.map((job) => (
                <Card
                  key={job.id}
                  as="article"
                  interactive
                  className="flex min-w-0 flex-col"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <CompanyAvatar
                        name={job.company.name}
                        logoUrl={job.company.logoUrl}
                        size="xs"
                      />
                      {job.company.id ? (
                        <a
                          href={companyProfileUrl(job.company.id, student)}
                          onClick={(e) => {
                            e.preventDefault();
                            openCompany(job.company.id!);
                          }}
                          className="truncate text-xs font-bold text-emerald-700 hover:underline"
                        >
                          {job.company.name}
                        </a>
                      ) : (
                        <p className="truncate text-xs font-bold text-emerald-700">
                          {job.company.name}
                        </p>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      job.workMode === "REMOTE"
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                        : job.workMode === "HYBRID"
                          ? "border-teal-200 bg-teal-50 text-teal-800"
                          : "border-sky-200 bg-sky-50 text-sky-800"
                    }`}>
                      {job.workMode}
                    </span>
                  </div>
                  {job.category?.name && <span className="mt-3 self-start rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{job.category.name}</span>}
                  <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#17212c]">
                    <a className="transition hover:text-[#007c5a]" href={listHref(job)}>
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
                  <a className="action-link mt-auto self-start pt-2" style={{ marginTop: "22px" }} href={listHref(job)}>
                    View job
                    <ArrowUpRight aria-hidden="true" size={15} />
                  </a>
                  {student && (
                    <div className="mt-4 space-y-3">
                      <SavedJobButton jobId={job.id} />
                      <StudentJobApplicationAction
                        jobId={job.id}
                        jobTitle={job.title}
                      />
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
          {result.meta.totalPages > 0 && <nav aria-label="Job pages" className="flex flex-wrap items-center gap-4 pt-2">
            <Button variant="secondary" disabled={busy || result.meta.page <= 1} onClick={() => goToPage(result.meta.page - 1)}>Previous</Button>
            <span className="text-sm font-medium text-[#5c6672]">Page {result.meta.page} of {result.meta.totalPages}</span>
            <Button variant="secondary" disabled={busy || result.meta.page >= result.meta.totalPages} onClick={() => goToPage(result.meta.page + 1)}>Next</Button>
          </nav>}
        </>
      )}
    </div>
  );
}
