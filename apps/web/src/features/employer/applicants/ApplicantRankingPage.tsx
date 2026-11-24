import { listEmployerJobs } from "../job-management/jobManagementApi";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Search,
} from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { BackendApplicantDataSource } from "./applicantDataSource";
import { getCandidateDetailHref } from "../components/candidateWorkflowLinks";
import {
  parseApplicantWorkflowUrlState,
  serializeApplicantWorkflowUrlState,
} from "./applicantWorkflowUrlState";
import {
  filterApplicants,
  paginateApplicants,
  type ApplicantListFilters,
} from "./applicantListUtils";
import { LatestRequestGate } from "./requestGate";
import type {
  Applicant,
  ApplicantDataState,
  ApplicantListResult,
} from "./types";

const applicantSourcePromise = Promise.resolve(new BackendApplicantDataSource());
const pageSize = 8;
const statuses = [
  "all",
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
] as const;

function ApplicantRankingPage() {
  const [initialUrlState] = useState(() => parseApplicantWorkflowUrlState(window.location.search));
  const [jobId,setJobId]=useState(initialUrlState.jobId);
  const [jobOptions,setJobOptions]=useState<{id:string;title:string}[]>([]);
  const [jobsError,setJobsError]=useState("");
  const [jobsLoading,setJobsLoading]=useState(true);
  const [jobRetry,setJobRetry]=useState(0);
  useEffect(() => {
    let active=true;
    void (async () => {
      const all:{id:string;title:string}[]=[];let pages=1;
      for(let page=1;page<=pages;page++){const result=await listEmployerJobs({page,pageSize:100});all.push(...result.data);pages=result.meta.totalPages;}
      if(active){setJobOptions(all);setJobId(current => current || all[0]?.id || "");}
    })().catch((error: unknown)=>{if(active)setJobsError(error instanceof Error ? error.message : "Could not load your jobs.");}).finally(()=>{if(active)setJobsLoading(false);});
    return()=>{active=false;};
  },[jobRetry]);
  const [state, setState] = useState<ApplicantDataState<ApplicantListResult>>({
    status: "loading",
  });
  const [filters, setFilters] = useState<ApplicantListFilters>(initialUrlState.filters);
  const [page, setPage] = useState(initialUrlState.page);
  const requestGate = useRef(new LatestRequestGate());
  const activeRequest = useRef<AbortController | null>(null);

  const fetchApplicants = useCallback(async (signal?: AbortSignal): Promise<
    ApplicantDataState<ApplicantListResult>
  > => {
    try {
      if (!jobId) return {status:"empty",source:"backend"};
      const applicantSource = await applicantSourcePromise;
      const loadAllPages = filters.scoreBand !== "all" || filters.sort !== "newest";
      const result = await applicantSource.listForJob(jobId, {
        search: filters.query,
        status: filters.status,
        page: loadAllPages ? 1 : page,
        pageSize: loadAllPages ? 50 : pageSize,
        loadAllPages,
      }, signal);
      if (!result) {
        return { status: "empty", source: "backend" };
      }
      return {
        status: "success",
        data: result,
        source: "backend",
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error ? error.message : "Unable to load applicants.",
      };
    }
  }, [filters, jobId, page]);

  const loadApplicants = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const requestId = requestGate.current.begin();
    setState({ status: "loading" });
    const result = await fetchApplicants(controller.signal);
    if (!requestGate.current.isCurrent(requestId)) return;
    if (
      result.status === "success" &&
      result.data.pagination &&
      filters.scoreBand === "all" &&
      filters.sort === "newest" &&
      page > Math.max(1, result.data.pagination.totalPages)
    ) {
      setPage(Math.max(1, result.data.pagination.totalPages));
      return;
    }
    setState(result);
  }, [fetchApplicants, filters.scoreBand, filters.sort, page]);

  const filteredApplicants = useMemo(
    () =>
      state.status === "success"
        ? filterApplicants(state.data.applicants, filters)
        : [],
    [filters, state],
  );
  const localProcessing = filters.scoreBand !== "all" || filters.sort !== "newest";
  const pageResult = state.status === "success" && !localProcessing && state.data.pagination
    ? {
        items: filteredApplicants,
        page: state.data.pagination.page,
        pageCount: Math.max(1, state.data.pagination.totalPages),
        total: state.data.pagination.total,
      }
    : paginateApplicants(filteredApplicants, page, pageSize);
  const resultCount =
    !localProcessing && state.status === "success" && state.data.pagination
      ? state.data.pagination.total
      : filteredApplicants.length;
  const hasActiveFilters =
    Boolean(filters.query.trim()) ||
    filters.status !== "all" ||
    filters.scoreBand !== "all";

  function updateFilters(patch: Partial<ApplicantListFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }

  useEffect(() => {
    const search = serializeApplicantWorkflowUrlState({ jobId, filters, page });
    window.history.replaceState(null, "", `${window.location.pathname}${search}`);
  }, [filters, jobId, page]);

  useEffect(() => {
    const gate = requestGate.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const requestId = gate.begin();
    void fetchApplicants(controller.signal).then((result) => {
      if (!gate.isCurrent(requestId)) return;
      if (
        result.status === "success" &&
        result.data.pagination &&
        filters.scoreBand === "all" &&
        filters.sort === "newest" &&
        page > Math.max(1, result.data.pagination.totalPages)
      ) {
        setPage(Math.max(1, result.data.pagination.totalPages));
        return;
      }
      setState(result);
    });
    return () => {
      gate.invalidate();
      controller.abort();
    };
  }, [fetchApplicants, filters.scoreBand, filters.sort, page]);

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Employer workspace / Hiring"
        title="Applicants and ranking"
        description="Review applicants for a specific job. Ranking information is shown only when supplied by the selected data source."
      />
      <label className="block text-sm font-semibold">Select job
        <select className="mt-2 block w-full max-w-xl rounded-xl border border-slate-300 p-3 sm:ml-3 sm:mt-0 sm:inline-block" disabled={jobsLoading || Boolean(jobsError)} value={jobId} onChange={event => {setJobId(event.target.value);setPage(1);}}>
          <option value="">Choose a job</option>{jobOptions.map(job=><option key={job.id} value={job.id}>{job.title}</option>)}
        </select>
      </label>
      {jobsLoading ? <p role="status">Loading your jobs…</p> : null}
      {jobsError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-rose-800"><p>{jobsError}</p><Button onClick={()=>{setJobsLoading(true);setJobsError("");setJobRetry((attempt)=>attempt+1);}} variant="secondary">Retry jobs</Button></div> : null}
      {!jobsLoading && !jobsError && jobOptions.length === 0 ? <Card className="py-8 text-center"><h2 className="font-semibold">No jobs available</h2><p className="mt-2 text-sm text-slate-600">Create a job before reviewing applicants.</p></Card> : null}
      {state.status === "loading" ? (
        <Card role="status">Loading applicant list…</Card>
      ) : null}
      {state.status === "error" ? (
        <Card className="flex flex-col items-start gap-3" role="alert">
          <p
            aria-live="assertive"
            className="flex items-center gap-2 text-sm text-rose-800"
          >
            <AlertCircle aria-hidden="true" size={18} />
            {state.message}
          </p>
          <Button
            onClick={() => void loadApplicants()}
            variant="secondary"
            icon={<RotateCw size={16} />}
          >
            Retry
          </Button>
        </Card>
      ) : null}
      {state.status === "empty" ? (
        <Card className="py-12 text-center">
          <h2 className="font-semibold">No applicants for this job</h2>
          <p className="mt-2 text-sm text-slate-600">
            Applicants will appear when submissions are available.
          </p>
        </Card>
      ) : null}
      {state.status === "success" ? (
        <section
          aria-labelledby="applicants-list-heading"
          className="space-y-4"
        >
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Human review required.</strong> Scores and evidence are supplied by the backend and do not determine hiring decisions. No score is shown when no match has been calculated.
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Selected job
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">
              {state.data.job.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="applicants-list-heading"
                className="text-lg font-semibold"
              >
                Applicant list
              </h2>
              <p className="text-sm text-slate-600">
                {resultCount} applicants match
                filters
              </p>
            </div>
          </div>
          <Card
            padding="sm"
            className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <label className="relative block min-w-0">
              <span className="sr-only">
                Search applicants by name or email
              </span>
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
              />
              <input
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                onChange={(event) =>
                  updateFilters({ query: event.target.value.slice(0, 100) })
                }
                maxLength={100}
                placeholder="Search applicants"
                type="search"
                value={filters.query}
              />
            </label>
            <label className="block min-w-0">
              <span className="sr-only">Filter by application status</span>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                onChange={(event) =>
                  updateFilters({
                    status: event.target
                      .value as ApplicantListFilters["status"],
                  })
                }
                value={filters.status}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status === "all"
                      ? "All statuses"
                      : status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-0">
              <span className="sr-only">Filter by provided match score</span>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                onChange={(event) =>
                  updateFilters({
                    scoreBand: event.target
                      .value as ApplicantListFilters["scoreBand"],
                  })
                }
                value={filters.scoreBand}
              >
                <option value="all">Any score</option>
                <option value="high">80% and above</option>
                <option value="mid">60–79%</option>
                <option value="low">Below 60%</option>
                <option value="unavailable">Score unavailable</option>
              </select>
            </label>
            <label className="block min-w-0">
              <span className="sr-only">Sort applicants</span>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                onChange={(event) =>
                  updateFilters({
                    sort: event.target.value as ApplicantListFilters["sort"],
                  })
                }
                value={filters.sort}
              >
                <option value="newest">Newest applications</option>
                <option value="score-desc">
                  Provided score: highest first
                </option>
              </select>
            </label>
          </Card>
          {pageResult.items.length ? (
            <div className="space-y-3">
              {pageResult.items.map((applicant) => (
                <ApplicantRow
                  applicant={applicant}
                  key={applicant.applicationId}
                />
              ))}
            </div>
          ) : (
            <Card className="py-10 text-center">
              <h3 className="font-semibold">
                {state.status === "success" &&
                state.data.pagination?.total === 0 &&
                !hasActiveFilters
                  ? "No applicants for this job"
                  : "No applicants match these filters"}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Change or clear filters to see more results.
              </p>
              <Button
                className="mt-3"
                onClick={() =>
                  updateFilters({
                    query: "",
                    status: "all",
                    scoreBand: "all",
                    sort: "newest",
                  })
                }
                variant="secondary"
              >
                Clear filters
              </Button>
            </Card>
          )}
          {pageResult.total > pageSize ? (
            <nav
              aria-label="Applicant pages"
              className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
            >
              <span className="text-sm text-slate-600">
                Page {pageResult.page} of {pageResult.pageCount} ·{" "}
                {pageResult.total} applicants
              </span>
              <div className="flex gap-2">
                <Button
                  aria-label="Previous applicant page"
                  disabled={pageResult.page === 1}
                  onClick={() => setPage(pageResult.page - 1)}
                  size="sm"
                  variant="secondary"
                  icon={<ChevronLeft size={16} />}
                >
                  Previous
                </Button>
                <Button
                  aria-label="Next applicant page"
                  disabled={pageResult.page === pageResult.pageCount}
                  onClick={() => setPage(pageResult.page + 1)}
                  size="sm"
                  variant="secondary"
                  icon={<ChevronRight size={16} />}
                >
                  Next
                </Button>
              </div>
            </nav>
          ) : null}
        </section>
      ) : null}
    </WorkspaceLayout>
  );
}

function ApplicantRow({ applicant }: { applicant: Applicant }) {
  return (
    <Card
      as="article"
      className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h3 className="truncate font-semibold text-slate-950">
          {applicant.candidateName}
        </h3>
        <p className="mt-1 break-all text-sm text-slate-600">
          {applicant.candidateEmail}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Application {applicant.applicationId} ·{" "}
          {applicant.status.replaceAll("_", " ")}
        </p>
      </div>
      <div className="shrink-0 text-left sm:text-right">
        <a className="mb-3 inline-block rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-emerald-800" href={getCandidateDetailHref(applicant.applicationId, window.location.search)}>View candidate</a>
        <p className="text-xs text-slate-500">Provided match score</p>
        <p
          className="text-xl font-semibold tabular-nums"
          aria-label={
            applicant.matchScore === null
              ? "Match score unavailable"
              : `Provided match score ${applicant.matchScore} percent`
          }
        >
          {applicant.matchScore === null
            ? "Not available"
            : `${applicant.matchScore}%`}
        </p>
        <time
          className="text-xs text-slate-500"
          dateTime={applicant.submittedAt}
        >
          {new Date(applicant.submittedAt).toLocaleDateString()}
        </time>
        {applicant.rankingEvidence ? (
          <details className="mt-3 max-w-md text-left sm:ml-auto">
            <summary className="min-h-11 cursor-pointer rounded-lg py-2 text-sm font-medium text-emerald-800 underline decoration-emerald-300 underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700">
              View ranking evidence
            </summary>
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-sm">
              <p className="font-medium text-slate-800">Matched skills</p>
              <p className="mt-1 text-slate-600">
                {applicant.rankingEvidence.matchedSkills.join(", ") ||
                  "None supplied"}
              </p>
              <p className="mt-3 font-medium text-slate-800">Missing skills</p>
              <p className="mt-1 text-slate-600">
                {applicant.rankingEvidence.missingSkills.join(", ") ||
                  "None supplied"}
              </p>
              <p className="mt-3 leading-5 text-slate-600">
                {applicant.rankingEvidence.explanation}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Source version: {applicant.rankingEvidence.engineVersion} ·
                Calculated{" "}
                {new Date(
                  applicant.rankingEvidence.calculatedAt,
                ).toLocaleString()}
              </p>
            </div>
          </details>
        ) : (
          <p className="mt-2 text-xs text-slate-500">
            Ranking evidence not provided
          </p>
        )}
      </div>
    </Card>
  );
}

export { ApplicantRankingPage };
