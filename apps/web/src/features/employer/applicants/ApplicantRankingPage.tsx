import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { listEmployerJobs } from "../job-management/jobManagementApi";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  MagnifyingGlass,
  ShieldCheck,
  UsersThree,
  WarningCircle,
} from "@phosphor-icons/react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import {
  KanbanBoard,
  KanbanCard,
  KanbanColumn,
  KanbanViewToggle,
  type KanbanViewMode,
} from "../../../components/ui/KanbanView";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { BackendApplicantDataSource } from "./applicantDataSource";
import { recalculateApplicationMatch } from "../recruitmentApi";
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
import { APPLICANT_LANES, groupApplicantsByStatus } from "./applicantKanban";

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
  const ui = useUiCopy();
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
  const [view, setView] = useState<KanbanViewMode>("list");
  const [recalculatingApplicationId, setRecalculatingApplicationId] = useState("");
  const [matchActionError, setMatchActionError] = useState("");
  const requestGate = useRef(new LatestRequestGate());
  const activeRequest = useRef<AbortController | null>(null);

  const fetchApplicants = useCallback(async (signal?: AbortSignal): Promise<
    ApplicantDataState<ApplicantListResult>
  > => {
    try {
      if (!jobId) return {status:"empty",source:"backend"};
      const applicantSource = await applicantSourcePromise;
      const result = await applicantSource.listForJob(jobId, {
        search: filters.query,
        status: filters.status,
        page,
        pageSize,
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
      page > Math.max(1, result.data.pagination.totalPages)
    ) {
      setPage(Math.max(1, result.data.pagination.totalPages));
      return;
    }
    setState(result);
  }, [fetchApplicants, page]);

  async function recalculateMatch(applicationId: string) {
    setRecalculatingApplicationId(applicationId);
    setMatchActionError("");
    try {
      await recalculateApplicationMatch(applicationId);
      await loadApplicants();
    } catch (error) {
      setMatchActionError(
        error instanceof Error ? error.message : ui("Match recalculation failed"),
      );
    } finally {
      setRecalculatingApplicationId("");
    }
  }

  const filteredApplicants = useMemo(
    () =>
      state.status === "success"
        ? filterApplicants(state.data.applicants, filters)
        : [],
    [filters, state],
  );
  const pageResult = state.status === "success" && state.data.pagination
    ? {
        items: filteredApplicants,
        page: state.data.pagination.page,
        pageCount: Math.max(1, state.data.pagination.totalPages),
        total: state.data.pagination.total,
      }
    : paginateApplicants(filteredApplicants, page, pageSize);
  const applicantsByStatus = groupApplicantsByStatus(pageResult.items);
  const resultCount =
    state.status === "success" && state.data.pagination
      ? state.data.pagination.total
      : filteredApplicants.length;
  const hasActiveFilters =
    Boolean(filters.query.trim()) ||
    filters.status !== "all";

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
  }, [fetchApplicants, page]);

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Hiring pipeline"
        eyebrowIcon={<UsersThree size={13} weight="duotone" aria-hidden="true" />}
        tone="violet"
        title={ui("Applicants and ranking")}
        description={ui("Review applicants for a specific job. Ranking information is shown only when supplied by the selected data source.")}
      />
      <Card padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex w-full flex-col gap-2 text-sm font-bold text-slate-800 sm:flex-row sm:items-center">
          <span className="shrink-0">{ui("Select job")}</span>
          <select className="field max-w-xl" disabled={jobsLoading || Boolean(jobsError)} value={jobId} onChange={event => {setJobId(event.target.value);setPage(1);}}>
            <option value="">{ui("Choose a job")}</option>{jobOptions.map(job=><option key={job.id} value={job.id}>{job.title}</option>)}
          </select>
        </label>
      </Card>
      {jobsLoading ? <p role="status" className="text-sm font-medium text-slate-600">{ui("Loading your jobs…")}</p> : null}
      {jobsError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-rose-800"><p>{ui(jobsError)}</p><Button onClick={()=>{setJobsLoading(true);setJobsError("");setJobRetry((attempt)=>attempt+1);}} variant="secondary">{ui("Retry jobs")}</Button></div> : null}
      {!jobsLoading && !jobsError && jobOptions.length === 0 ? <Card className="py-8 text-center"><h2 className="font-semibold">{ui("No jobs available")}</h2><p className="mt-2 text-sm text-slate-600">{ui("Create a job before reviewing applicants.")}</p></Card> : null}
      {state.status === "loading" ? (
        <Card role="status">{ui("Loading applicant list…")}</Card>
      ) : null}
      {state.status === "error" ? (
        <Card className="flex flex-col items-start gap-3" role="alert">
          <p
            aria-live="assertive"
            className="flex items-center gap-2 text-sm text-rose-800"
          >
            <WarningCircle aria-hidden="true" size={18} weight="duotone" />
            {state.message}
          </p>
          <Button
            onClick={() => void loadApplicants()}
            variant="secondary"
            icon={<ArrowsClockwise size={16} weight="bold" />}
          >
            {ui("Retry")}
          </Button>
        </Card>
      ) : null}
      {state.status === "empty" ? (
        <Card className="py-12 text-center">
          <h2 className="font-semibold">{ui("No applicants for this job")}</h2>
          <p className="mt-2 text-sm text-slate-600">
            {ui("Applicants will appear when submissions are available.")}
          </p>
        </Card>
      ) : null}
      {state.status === "success" ? (
        <section
          aria-labelledby="applicants-list-heading"
          className="space-y-4"
        >
          {matchActionError ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              {matchActionError}
            </p>
          ) : null}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 to-orange-50/50 p-4 text-sm text-amber-950">
            <span className="cm-icon-badge cm-icon-badge--amber size-9 shrink-0" aria-hidden="true">
              <ShieldCheck size={18} weight="duotone" />
            </span>
            <p className="leading-6">
              <strong>{ui("Human review required.")}</strong> {ui("Scores and evidence are supplied by the backend and do not determine hiring decisions. No score is shown when no match has been calculated.")}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 via-white to-emerald-50/60 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              {ui("Selected job")}
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-slate-950">
              {state.data.job.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="applicants-list-heading"
                className="text-lg font-bold text-slate-950"
              >
                {ui("Applicant list")}
              </h2>
              <p className="text-sm text-slate-600">
                {resultCount} {ui("applicants match filters")}
              </p>
            </div>
            <KanbanViewToggle
              value={view}
              onChange={setView}
              groupLabel={ui("Applicant view")}
              listLabel={ui("List view")}
              kanbanLabel={ui("Kanban view")}
            />
          </div>
          <Card
            padding="sm"
            className="grid min-w-0 gap-3 sm:grid-cols-2"
          >
            <label className="relative block min-w-0">
              <span className="sr-only">
                {ui("Search applicants by name or email")}
              </span>
              <MagnifyingGlass
                aria-hidden="true"
                weight="duotone"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={17}
              />
              <input
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
                onChange={(event) =>
                  updateFilters({ query: event.target.value.slice(0, 100) })
                }
                maxLength={100}
                placeholder={ui("Search applicants")}
                type="search"
                value={filters.query}
              />
            </label>
            <label className="block min-w-0">
              <span className="sr-only">{ui("Filter by application status")}</span>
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
                      ? ui("All statuses")
                      : status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </Card>
          {pageResult.items.length && view === "list" ? (
            <div className="space-y-3">
              {pageResult.items.map((applicant) => (
                <ApplicantRow
                  applicant={applicant}
                  isRecalculating={recalculatingApplicationId === applicant.applicationId}
                  onRecalculate={() => void recalculateMatch(applicant.applicationId)}
                  key={applicant.applicationId}
                />
              ))}
            </div>
          ) : pageResult.items.length ? (
            <KanbanBoard label={ui("Applicants grouped by status")}>
              {APPLICANT_LANES.map((lane) => {
                const laneApplicants = applicantsByStatus[lane.id];
                return (
                  <KanbanColumn
                    key={lane.id}
                    title={ui(lane.label)}
                    count={laneApplicants.length}
                  >
                    {laneApplicants.length > 0 ? (
                      laneApplicants.map((applicant) => (
                        <KanbanCard key={applicant.applicationId}>
                          <ApplicantRow
                            applicant={applicant}
                            isRecalculating={
                              recalculatingApplicationId ===
                              applicant.applicationId
                            }
                            onRecalculate={() =>
                              void recalculateMatch(applicant.applicationId)
                            }
                          />
                        </KanbanCard>
                      ))
                    ) : (
                      <p className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm text-slate-500">
                        {ui("No applicants in this stage")}
                      </p>
                    )}
                  </KanbanColumn>
                );
              })}
            </KanbanBoard>
          ) : (
            <Card className="py-10 text-center">
              <h3 className="font-semibold">
                {state.status === "success" &&
                state.data.pagination?.total === 0 &&
                !hasActiveFilters
                  ? ui("No applicants for this job")
                  : ui("No applicants match these filters")}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {ui("Change or clear filters to see more results.")}
              </p>
              <Button
                className="mt-3"
                onClick={() =>
                  updateFilters({
                    query: "",
                    status: "all",
                  })
                }
                variant="secondary"
              >
                {ui("Clear filters")}
              </Button>
            </Card>
          )}
          {pageResult.total > pageSize ? (
            <nav
              aria-label={ui("Applicant pages")}
              className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
            >
              <span className="text-sm text-slate-600">
                {ui("Page")} {pageResult.page} {ui("of")} {pageResult.pageCount} ·{" "}
                {pageResult.total} {ui("applicants")}
              </span>
              <div className="flex gap-2">
                <Button
                  aria-label={ui("Previous applicant page")}
                  disabled={pageResult.page === 1}
                  onClick={() => setPage(pageResult.page - 1)}
                  size="sm"
                  variant="secondary"
                  icon={<CaretLeft size={16} weight="bold" />}
                >
                  {ui("Previous")}
                </Button>
                <Button
                  aria-label={ui("Next applicant page")}
                  disabled={pageResult.page === pageResult.pageCount}
                  onClick={() => setPage(pageResult.page + 1)}
                  size="sm"
                  variant="secondary"
                  icon={<CaretRight size={16} weight="bold" />}
                >
                  {ui("Next")}
                </Button>
              </div>
            </nav>
          ) : null}
        </section>
      ) : null}
    </WorkspaceLayout>
  );
}

function ApplicantRow({
  applicant,
  isRecalculating,
  onRecalculate,
}: {
  applicant: Applicant;
  isRecalculating: boolean;
  onRecalculate: () => void;
}) {
  const ui = useUiCopy();
  const errorCode = applicant.rankingEvidence?.errorCode;
  const visibleErrorCode =
    errorCode && /^[A-Z0-9_]{1,64}$/.test(errorCode) ? errorCode : null;
  const canRetry =
    applicant.rankingEvidence === null ||
    ["PENDING", "FAILED", "STALE", "UNAVAILABLE"].includes(
      applicant.matchStatus,
    );
  const isCheckingCvAnalysis =
    applicant.matchStatus === "PENDING" &&
    applicant.rankingEvidence !== null;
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
          {ui("Application")} {applicant.applicationId} ·{" "}
          {applicant.status.replaceAll("_", " ")}
        </p>
      </div>
      <div className="shrink-0 text-left sm:text-right">
        <a className="mb-3 inline-block rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-emerald-800" href={getCandidateDetailHref(applicant.applicationId, window.location.search)}>{ui("View candidate")}</a>
        <p className="text-xs text-slate-500">{ui("Provided match score")}</p>
        <p
          className="text-xl font-semibold tabular-nums"
          aria-label={
            applicant.matchScore === null
              ? ui("Match score unavailable")
              : ui("Provided match score {0} percent", applicant.matchScore)
          }
        >
          {applicant.matchScore === null
            ? ui("Not available")
            : `${applicant.matchScore}%`}
        </p>
        {applicant.matchScore === null ? (
          <div className="mt-2">
            <p className="text-xs text-slate-600">
              {ui(
                applicant.matchStatus === "PROCESSING"
                  ? "Match calculation in progress"
                  : applicant.matchStatus === "FAILED"
                    ? "Match calculation failed"
                    : applicant.matchStatus === "STALE"
                      ? "Match recalculation required"
                      : applicant.matchStatus === "PENDING"
                        ? "Match calculation pending"
                        : applicant.matchStatus === "SOURCE_UNAVAILABLE"
                          ? "Submitted CV analysis unavailable"
                          : applicant.matchStatus === "INSUFFICIENT_EVIDENCE"
                            ? "CV analysis contains insufficient skill evidence"
                      : applicant.matchStatus === "UNAVAILABLE"
                        ? "Match score unavailable"
                        : "No match calculated",
              )}
            </p>
            {visibleErrorCode ? (
              <p className="mt-1 text-xs text-rose-700">
                {ui("Calculation error: {0}", visibleErrorCode)}
              </p>
            ) : null}
            {canRetry ? (
              <Button
                className="mt-2"
                disabled={isRecalculating}
                onClick={onRecalculate}
                size="sm"
                variant="secondary"
                icon={<ArrowsClockwise size={15} weight="bold" />}
              >
                {isRecalculating
                  ? ui(isCheckingCvAnalysis ? "Checking CV analysis…" : "Recalculating…")
                  : ui(isCheckingCvAnalysis ? "Check CV analysis" : "Recalculate match")}
              </Button>
            ) : null}
          </div>
        ) : null}
        <time
          className="text-xs text-slate-500"
          dateTime={applicant.submittedAt}
        >
          {new Date(applicant.submittedAt).toLocaleDateString()}
        </time>
        {applicant.rankingEvidence ? (
          <details className="mt-3 max-w-md text-left sm:ml-auto">
            <summary className="min-h-11 cursor-pointer rounded-lg py-2 text-sm font-medium text-emerald-800 underline decoration-emerald-300 underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700">
              {ui("View ranking evidence")}
            </summary>
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-sm">
              <p className="font-medium text-slate-800">{ui("Matched skills")}</p>
              <p className="mt-1 text-slate-600">
                {applicant.rankingEvidence.matchedSkills.join(", ") ||
                  ui("None supplied")}
              </p>
              <p className="mt-3 font-medium text-slate-800">{ui("Missing skills")}</p>
              <p className="mt-1 text-slate-600">
                {applicant.rankingEvidence.missingSkills.join(", ") ||
                  ui("None supplied")}
              </p>
              <p className="mt-3 leading-5 text-slate-600">
                {applicant.rankingEvidence.explanation ?? ui("No explanation was provided.")}
              </p>
              {applicant.rankingEvidence.requirementsSource === "DESCRIPTION_INFERRED" ? (
                <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs leading-5 text-amber-950">
                  {ui("Job skills were inferred from the description; this score is an estimate, not employer-tagged requirements.")}
                </p>
              ) : null}
              {applicant.rankingEvidence.supportingEvidence
                .filter((item) => item.source === "PROJECT")
                .map((item, index) => (
                  <p className="mt-2 text-xs leading-5 text-slate-600" key={`${item.skill}-${index}`}>
                    <strong>{ui("Project evidence")}: {item.skill}.</strong> {item.excerpt}
                  </p>
                ))}
              {applicant.rankingEvidence.supportingEvidence
                .filter((item) => item.source === "EXPERIENCE")
                .map((item, index) => (
                  <p className="mt-2 text-xs leading-5 text-slate-600" key={`${item.skill}-${index}`}>
                    <strong>{ui("Experience evidence")}: {item.skill}.</strong> {item.excerpt}
                  </p>
                ))}
              <p className="mt-2 text-xs text-slate-500">
                {ui("Source version:")} {applicant.rankingEvidence.engineVersion} {ui("· Calculated")}{" "}
                {new Date(
                  applicant.rankingEvidence.calculatedAt,
                ).toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {applicant.rankingEvidence.cvAnalysisProvider
                  ? ui(
                      "CV extraction source: {0} ({1})",
                      applicant.rankingEvidence.cvAnalysisProvider,
                      applicant.rankingEvidence.cvAnalysisModel ??
                        ui("Model unavailable"),
                    )
                  : ui("CV extraction source unavailable")}
              </p>
            </div>
          </details>
        ) : (
          <p className="mt-2 text-xs text-slate-500">
            {ui("Ranking evidence not provided")}
          </p>
        )}
      </div>
    </Card>
  );
}

export { ApplicantRankingPage };
