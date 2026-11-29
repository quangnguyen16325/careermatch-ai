import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Briefcase, PlusCircle } from "@phosphor-icons/react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { CompanyProfileSection } from "../components/CompanyProfileSection";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { JobManagementSection } from "../components/JobManagementSection";
import { useCompanyProfile } from "../useCompanyProfile";
import { JobEditorForm } from "../components/JobEditorForm";
import { Button } from "../../../components/ui/Button";
import { useI18n } from "../../../shared/i18n";
import { createJobDraft, getEmployerJob, mapEmployerJob, updateJobDraft } from "../job-editor/jobApi";
import type { UpdateJobInput } from "../job-editor/types";
import {
  closeEmployerJob,
  listEmployerJobs,
  performEmployerJobAction,
  EmployerJobsApiError,
} from "../job-management/jobManagementApi";
import { isCurrentEmployerJobsQuery } from "../job-management/jobListUtils";
import type { JobPosting } from "../types";
import type {
  EmployerJobsPage,
  EmployerJobsQuery,
  EmployerJobMutationAction,
} from "../job-management/types";

function EmployerCompanyJobsPage() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const { company, sectionProps } = useCompanyProfile();
  const [editing, setEditing] = useState<JobPosting | "new" | null>(null);
  const [editorError, setEditorError] = useState("");
  const [editorLoading, setEditorLoading] = useState(false);
  const editorVersion = useRef(0);
  async function editJob(id: string) {
    const version = ++editorVersion.current;
    setEditorLoading(true); setEditorError("");
    try {
      const job = mapEmployerJob(await getEmployerJob(id));
      if (version === editorVersion.current) setEditing(job);
    } catch(error) { if (version === editorVersion.current) setEditorError(error instanceof Error ? error.message : "Could not load this job."); }
    finally { if (version === editorVersion.current) setEditorLoading(false); }
  }
  const [jobsPage, setJobsPage] = useState<EmployerJobsPage | null>(null);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState<EmployerJobsQuery>({
    page: 1,
    pageSize: 20,
  });
  const requestVersion = useRef(0);
  const queryRef = useRef(query);
  const mountedRef = useRef(true);

  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const retryJobs = useCallback(() => {
    setLoadingJobs(true);
    setJobsError("");
    setReloadKey((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const version = ++requestVersion.current;
    let pageAdjusted = false;
    void listEmployerJobs(query, controller.signal)
      .then((result) => {
        if (version !== requestVersion.current) return;
        const lastPage = Math.max(result.meta.totalPages, 1);
        if (result.meta.page > lastPage) {
          pageAdjusted = true;
          setQuery((current) => ({ ...current, page: lastPage }));
          return;
        }
        setJobsPage(result);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        if (version === requestVersion.current)
          setJobsError(
            error instanceof EmployerJobsApiError
              ? error.message
              : "Could not load job postings. Try again.",
          );
      })
      .finally(() => {
        if (version === requestVersion.current && !pageAdjusted)
          setLoadingJobs(false);
      });
    return () => controller.abort();
  }, [query, reloadKey]);

  const updateQuery = useCallback((change: Partial<EmployerJobsQuery>) => {
    setLoadingJobs(true);
    setJobsError("");
    setQuery((current) => ({ ...current, ...change }));
  }, []);

  const closeJob = useCallback(
    async (jobId: string) => {
      let activeVersion = ++requestVersion.current;
      const queryAtStart = query;
      setLoadingJobs(true);
      setJobsError("");
      try {
        const updatedJob = await closeEmployerJob(jobId);
        if (!mountedRef.current) return false;
        setJobsPage((current) =>
          current
            ? {
                ...current,
                data: current.data.map((job) =>
                  job.id === jobId ? updatedJob : job,
                ),
              }
            : current,
        );
        if (!isCurrentEmployerJobsQuery(queryAtStart, queryRef.current))
          return true;
        activeVersion = ++requestVersion.current;
        try {
          const refreshed = await listEmployerJobs(queryAtStart);
          if (
            mountedRef.current &&
            activeVersion === requestVersion.current &&
            isCurrentEmployerJobsQuery(queryAtStart, queryRef.current)
          ) {
            setJobsPage(refreshed);
          }
          return true;
        } catch {
          return false;
        }
      } finally {
        if (mountedRef.current && activeVersion === requestVersion.current)
          setLoadingJobs(false);
      }
    },
    [query],
  );

  const runJobAction = useCallback(
    async (jobId: string, action: EmployerJobMutationAction) => {
      const activeVersion = ++requestVersion.current;
      let ownedRequestVersion = activeVersion;
      const queryAtStart = queryRef.current;
      setLoadingJobs(true);
      setJobsError("");
      try {
        const updatedJob = await performEmployerJobAction(jobId, action);
        if (!mountedRef.current) return false;
        setJobsPage((current) =>
          current
            ? {
                ...current,
                data:
                  updatedJob === null
                    ? current.data.filter((job) => job.id !== jobId)
                    : current.data.map((job) =>
                        job.id === jobId ? updatedJob : job,
                      ),
              }
            : current,
        );
        if (!isCurrentEmployerJobsQuery(queryAtStart, queryRef.current))
          return true;
        const refreshVersion = ++requestVersion.current;
        ownedRequestVersion = refreshVersion;
        try {
          const refreshed = await listEmployerJobs(queryAtStart);
          if (
            mountedRef.current &&
            refreshVersion === requestVersion.current &&
            isCurrentEmployerJobsQuery(queryAtStart, queryRef.current)
          ) {
            setJobsPage(refreshed);
          }
          return true;
        } catch {
          return false;
        }
      } finally {
        if (
          mountedRef.current &&
          requestVersion.current === ownedRequestVersion
        )
          setLoadingJobs(false);
      }
    },
    [],
  );

  return (
    <WorkspaceLayout
      className="space-y-10 sm:space-y-12"
      header={
        <EmployerWorkspaceHeader
          companyName={company?.name || tx("Your company", "Công ty của bạn")}
        />
      }
    >
      <div className="grid gap-10 sm:gap-12">
        <CompanyProfileSection {...sectionProps} />
        <div className="border-t border-slate-200/80 pt-8 sm:pt-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="cm-icon-badge cm-icon-badge--sky size-10" aria-hidden="true">
                <Briefcase size={20} weight="duotone" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--cm-sky)]">
                  {tx("Recruitment pipeline", "Quy trình tuyển dụng")}
                </p>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--cm-ink)]">
                  {tx("Job postings", "Tin tuyển dụng")}
                </h2>
              </div>
            </div>
            <Button
              disabled={editorLoading}
              icon={<PlusCircle size={18} weight="duotone" aria-hidden="true" />}
              onClick={() => { ++editorVersion.current; setEditing("new"); setEditorError(""); }}
            >
              {tx("Create job", "Đăng tin tuyển dụng")}
            </Button>
          </div>
          <div className="mb-5 space-y-4">
            {editorLoading ? <p role="status" className="text-sm font-medium text-slate-600">{ui("Loading job editor…")}</p> : null}
            {editorError ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">{ui(editorError)}</p> : null}
            {editing ? <JobEditorForm key={editing === "new" ? "new" : editing.id}
              job={editing === "new" ? undefined : editing}
              initialSkills={editing === "new" ? [] : editing.requiredSkills}
              onCancel={() => { ++editorVersion.current; setEditing(null); }}
              onSubmitDraft={async draft => {
                ++requestVersion.current;
                if (editing === "new") await createJobDraft(draft as Parameters<typeof createJobDraft>[0]);
                else await updateJobDraft(editing.id, draft as UpdateJobInput);
                setEditing(null); retryJobs();
              }} /> : null}
          </div>
          <JobManagementSection
            onEditJob={id => void editJob(id)}
            error={jobsError}
            loading={loadingJobs}
            onCloseJob={closeJob}
            onJobAction={runJobAction}
            onQueryChange={updateQuery}
            onRetry={retryJobs}
            page={jobsPage}
            query={query}
          />
        </div>
      </div>
    </WorkspaceLayout>
  );
}

export { EmployerCompanyJobsPage };
