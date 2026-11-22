import { useCallback, useEffect, useRef, useState } from "react";
import { BriefcaseBusiness } from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { CompanyProfileSection } from "../components/CompanyProfileSection";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { JobManagementSection } from "../components/JobManagementSection";
import { useCompanyProfile } from "../useCompanyProfile";
import { JobEditorForm } from "../components/JobEditorForm";
import { Button } from "../../../components/ui/Button";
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
          companyName={company?.name || "Your company"}
        />
      }
    >
      <div className="grid gap-10 sm:gap-12">
        <CompanyProfileSection {...sectionProps} />
        <div className="border-t border-slate-200 pt-8 sm:pt-10">
          <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-500">
            <BriefcaseBusiness size={16} />
            Job postings
          </div>
          <div className="mb-5 space-y-4">
            <Button disabled={editorLoading} onClick={() => { ++editorVersion.current; setEditing("new"); setEditorError(""); }}>Create job</Button>
            {editorLoading ? <p role="status">Loading job editor…</p> : null}
            {editorError ? <p role="alert">{editorError}</p> : null}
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
