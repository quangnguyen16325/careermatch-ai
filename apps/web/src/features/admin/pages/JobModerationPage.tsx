import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import {
  StatusBadge,
  type StatusTone,
} from "../../../components/ui/StatusBadge";
import { AdminJobDetailsDialog } from "../components/AdminJobDetailsDialog";
import { AdminJobDecisionDialog } from "../components/AdminJobDecisionDialog";
import {
  AdminJobsApiError,
  getAdminJobs,
  moderateAdminJob,
} from "../job-moderation/adminJobsApi";
import {
  getAdminJobDecisionStatus,
  isAdminJobActionAllowed,
} from "../job-moderation/moderationRules";
import type {
  AdminJobAction,
  AdminJobModerationPage,
  AdminJobStatus,
  AdminModerationJob,
} from "../job-moderation/types";

const PAGE_SIZE = 20;

function JobModerationPage() {
  const ui = useUiCopy();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AdminJobStatus | "">("PENDING_APPROVAL");
  const [pageNumber, setPageNumber] = useState(1);
  const [requestNumber, setRequestNumber] = useState(0);
  const [data, setData] = useState<AdminJobModerationPage | null>(null);
  const [selectedJob, setSelectedJob] = useState<AdminModerationJob | null>(
    null,
  );
  const [activeAction, setActiveAction] = useState<AdminJobAction | null>(null);
  const [pendingAction, setPendingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const requestSequence = useRef(0);
  const mutationPending = useRef(false);
  const mounted = useRef(true);
  const refreshContext = useRef<"saved" | "unknown" | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const sequence = ++requestSequence.current;
    void getAdminJobs(
      {
        page: pageNumber,
        pageSize: PAGE_SIZE,
        search: search.trim() || undefined,
        status: status || undefined,
      },
      controller.signal,
    )
      .then((result) => {
        if (
          !controller.signal.aborted &&
          sequence === requestSequence.current
        ) {
          setData(result);
          setLoading(false);
          setError(null);
          refreshContext.current = null;
        }
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted || sequence !== requestSequence.current)
          return;
        setError(getRefreshErrorMessage(reason, refreshContext.current));
        refreshContext.current = null;
        setLoading(false);
      });
    return () => {
      controller.abort();
      requestSequence.current += 1;
    };
  }, [pageNumber, requestNumber, search, status]);

  const isLoading = loading;
  const items = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 0;

  function updateSearch(value: string) {
    setLoading(true);
    setError(null);
    setSearch(value);
    setPageNumber(1);
  }

  function updateStatus(value: AdminJobStatus | "") {
    setLoading(true);
    setError(null);
    setStatus(value);
    setPageNumber(1);
  }

  function updatePage(value: number) {
    setLoading(true);
    setError(null);
    setPageNumber(value);
  }

  function retry() {
    setLoading(true);
    setError(null);
    setRequestNumber((number) => number + 1);
  }

  async function confirmAction(reason?: string) {
    if (!selectedJob || !activeAction || mutationPending.current) return;
    if (!isAdminJobActionAllowed(selectedJob.status, activeAction)) {
      setActionError(
        "This decision is no longer available for the current job status. Reload the list and review it again.",
      );
      return;
    }

    mutationPending.current = true;
    setPendingAction(true);
    setActionError(null);
    try {
      const updated = await moderateAdminJob(
        selectedJob.id,
        getAdminJobDecisionStatus(activeAction),
        reason,
      );
      if (!mounted.current) return;
      setSelectedJob((current) =>
        current?.id === updated.id ? { ...current, ...updated } : current,
      );
      setNotice(
        `Job ${activeAction === "approve" ? "approved" : activeAction === "reject" ? "rejected" : "closed"} successfully.`,
      );
      refreshContext.current = "saved";
      setActiveAction(null);
      setRequestNumber((number) => number + 1);
      setLoading(true);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof AdminJobsApiError && error.outcomeUnknown) {
        setNotice(
          "The decision outcome could not be confirmed. The request was not retried; reload the queue to inspect the current server status.",
        );
        refreshContext.current = "unknown";
        setSelectedJob(null);
        setActiveAction(null);
        setRequestNumber((number) => number + 1);
        setLoading(true);
      } else {
        setActionError(getActionErrorMessage(error));
      }
    } finally {
      mutationPending.current = false;
      if (mounted.current) setPendingAction(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        description={ui("Review job listings submitted by companies and take actions supported by the moderation workflow.")}
        eyebrow="Trust and safety"
        title={ui("Job moderation")}
      />
      {notice ? (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
          role="status"
        >
          {notice}
        </p>
      ) : null}
      <Card
        as="div"
        padding="sm"
        className="grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem]"
      >
        <label className="relative block min-w-0">
          <span className="sr-only">{ui("Search job title or company")}</span>
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-500/10"
            onChange={(event) => updateSearch(event.target.value)}
            placeholder={ui("Search job or company")}
            type="search"
            value={search}
          />
        </label>
        <label className="block">
          <span className="sr-only">{ui("Filter by job status")}</span>
          <select
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-500/10"
            onChange={(event) =>
              updateStatus(event.target.value as AdminJobStatus | "")
            }
            value={status}
          >
            <option value="PENDING_APPROVAL">{ui("Pending approval")}</option>
            <option value="">{ui("All statuses")}</option>
            <option value="DRAFT">{ui("Draft")}</option>
            <option value="PUBLISHED">{ui("Published")}</option>
            <option value="REJECTED">{ui("Rejected")}</option>
            <option value="CLOSED">{ui("Closed")}</option>
          </select>
        </label>
      </Card>

      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-950">{ui("Job listings")}</h2>
          <p aria-live="polite" className="mt-1 text-sm text-slate-500">
            {data
              ? ui("{0} matching listings", data.meta.total)
              : ui("Admin job records")}
          </p>
        </div>
        <p className="text-xs text-slate-500">
          {ui("Live data from the Admin jobs API")}
        </p>
      </div>

      {isLoading ? (
        <Card className="py-12 text-center" role="status">
          <RefreshCw
            aria-hidden="true"
            className="mx-auto size-6 animate-spin text-emerald-700"
          />
          <p className="mt-3 text-sm text-slate-600">{ui("Loading job listings…")}</p>
        </Card>
      ) : error ? (
        <Card className="py-10 text-center" role="alert">
          <AlertCircle
            aria-hidden="true"
            className="mx-auto size-8 text-rose-700"
          />
          <h3 className="mt-3 font-semibold text-slate-950">
            {ui("Could not load job listings")}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            {ui(error)}
          </p>
          <Button
            className="mt-4"
            icon={<RefreshCw aria-hidden="true" size={16} />}
            onClick={retry}
            variant="secondary"
          >
            {ui("Retry")}
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <h3 className="text-lg font-semibold text-slate-950">
            {ui("No matching job listings")}
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            {ui("Try a different search or status filter.")}
          </p>
        </Card>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
            <table className="w-full min-w-[850px] text-left text-sm">
              <caption className="sr-only">{ui("Job listings for moderation")}</caption>
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{ui("Job")}</th>
                  <th className="px-4 py-3">{ui("Company")}</th>
                  <th className="px-4 py-3">{ui("Status")}</th>
                  <th className="px-4 py-3">{ui("Created")}</th>
                  <th className="px-4 py-3">{ui("Applications")}</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">{ui("Actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((job) => (
                  <JobTableRow
                    job={job}
                    key={job.id}
                    onSelect={() => setSelectedJob(job)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {items.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onSelect={() => setSelectedJob(job)}
              />
            ))}
          </div>
          <nav
            aria-label={ui("Job moderation pages")}
            className="flex items-center justify-between gap-3"
          >
            <p className="text-sm text-slate-600">
              {ui("Page")} {data?.meta.page ?? pageNumber} {ui("of")} {Math.max(totalPages, 1)}
            </p>
            <div className="flex gap-2">
              <Button
                disabled={pageNumber <= 1}
                icon={<ChevronLeft aria-hidden="true" size={16} />}
                onClick={() => updatePage(Math.max(1, pageNumber - 1))}
                variant="secondary"
              >
                {ui("Previous")}
              </Button>
              <Button
                disabled={totalPages === 0 || pageNumber >= totalPages}
                icon={<ChevronRight aria-hidden="true" size={16} />}
                onClick={() => updatePage(pageNumber + 1)}
                variant="secondary"
              >
                {ui("Next")}
              </Button>
            </div>
          </nav>
        </>
      )}
      {selectedJob ? (
        <AdminJobDetailsDialog
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onAction={(action) => {
            setActionError(null);
            setActiveAction(action);
          }}
        />
      ) : null}
      {selectedJob && activeAction ? (
        <AdminJobDecisionDialog
          action={activeAction}
          error={actionError}
          job={selectedJob}
          onClose={() => {
            if (!pendingAction) {
              setActiveAction(null);
              setActionError(null);
            }
          }}
          onConfirm={confirmAction}
          pending={pendingAction}
        />
      ) : null}
    </div>
  );
}

function JobTableRow({
  job,
  onSelect,
}: {
  job: AdminModerationJob;
  onSelect: () => void;
}) {
  const ui = useUiCopy();
  return (
    <tr className="text-slate-700">
      <td className="max-w-64 px-4 py-4 font-medium text-slate-950">
        {job.title}
      </td>
      <td className="px-4 py-4">{job.company.name}</td>
      <td className="px-4 py-4">
        <JobStatusBadge status={job.status} />
      </td>
      <td className="px-4 py-4">{formatDate(job.createdAt)}</td>
      <td className="px-4 py-4 tabular-nums">{job._count.applications}</td>
      <td className="px-4 py-4">
        <Button onClick={onSelect} size="sm" variant="secondary">
          {ui("View details")}
        </Button>
      </td>
    </tr>
  );
}

function JobCard({
  job,
  onSelect,
}: {
  job: AdminModerationJob;
  onSelect: () => void;
}) {
  const ui = useUiCopy();
  return (
    <Card as="article" padding="md" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 font-semibold text-slate-950">
          {job.title}
        </h3>
        <JobStatusBadge status={job.status} />
      </div>
      <p className="text-sm text-slate-600">{job.company.name}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>{job.location || ui("Location not specified")}</span>
        <span>{formatDate(job.createdAt)}</span>
        <span>{job._count.applications} {ui("applications")}</span>
      </div>
      <Button className="w-full" onClick={onSelect} variant="secondary">
        {ui("View details")}
      </Button>
    </Card>
  );
}

function JobStatusBadge({ status }: { status: AdminJobStatus }) {
  const tone: StatusTone =
    status === "PUBLISHED"
      ? "success"
      : status === "PENDING_APPROVAL"
        ? "warning"
        : status === "REJECTED"
          ? "danger"
          : "neutral";
  const label: Record<AdminJobStatus, string> = {
    DRAFT: "Draft",
    PENDING_APPROVAL: "Pending approval",
    PUBLISHED: "Published",
    REJECTED: "Rejected",
    CLOSED: "Closed",
  };
  return <StatusBadge tone={tone}>{label[status]}</StatusBadge>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(date);
}

function getLoadErrorMessage(error: unknown) {
  if (!(error instanceof AdminJobsApiError))
    return "An unexpected error occurred. Retry the request.";
  if (error.status === 401)
    return "Your session has expired. Sign in again, then retry.";
  if (error.status === 403)
    return "Your account does not have permission to review jobs.";
  return error.status === 0
    ? error.message
    : "The job moderation service could not return the list. Retry the request.";
}

function getRefreshErrorMessage(
  error: unknown,
  context: "saved" | "unknown" | null,
) {
  const prefix =
    context === "saved"
      ? "The decision was saved, but the queue could not refresh."
      : context === "unknown"
        ? "The decision outcome is unknown and the queue could not refresh."
        : "";
  const detail = getLoadErrorMessage(error);
  return prefix ? `${prefix} ${detail}` : detail;
}

function getActionErrorMessage(error: unknown) {
  if (!(error instanceof AdminJobsApiError))
    return "The decision could not be completed. Retry after reviewing the current job status.";
  if (error.status === 401)
    return "Your Admin session expired. Sign in again before making this decision.";
  if (error.status === 403)
    return "Your account does not have permission to moderate jobs.";
  if (error.status === 404)
    return "This job no longer exists. Reload the queue to see current records.";
  if (error.code === "INVALID_STATE_TRANSITION")
    return "The job status changed or this decision is not allowed. Reload the queue before trying again.";
  if (error.code === "REJECTION_REASON_REQUIRED")
    return "Enter a valid rejection reason before submitting.";
  return error.status === 0
    ? error.message
    : "The server could not complete this decision. Review the current status and retry if appropriate.";
}

export { JobModerationPage };
