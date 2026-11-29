import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { Modal } from "../../../components/ui/Modal";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarDays, Flag, Search, ShieldAlert, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge, type StatusTone } from "../../../components/ui/StatusBadge";
import { AdminActionDialog } from "../components/AdminActionDialog";
import { filterAndSortReports } from "../reports/reportAnalytics";
import type { ReportFilterCriteria, ReportSortOrder } from "../reports/types";
import type { AdminReport, ReportStatus } from "../types";
import { AdminReportsApiError, getAdminReports, updateAdminReportStatus } from "../reports/adminReportsApi";
import { mapAdminReport } from "../reports/reportMapping";
import type { AdminReportStatus, AdminReportTargetType } from "../reports/apiTypes";
import { toAdminReportsQuery } from "../reports/reportQuery";
import { getReportStatusChoices } from "../reports/reportStatusChoices";

const reportStatusLabels: Record<AdminReportStatus, ReportStatus> = {
  OPEN: "Open",
  REVIEWING: "Reviewing",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};
import { getAdminReportDetails } from "../reports/adminReportsApi";

function ReportManagementPage() {
  const ui = useUiCopy();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReportStatus | "All statuses">("All statuses");
  const [targetType, setTargetType] = useState<AdminReportTargetType | "All types">("All types");
  const [sortOrder, setSortOrder] = useState<ReportSortOrder>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<AdminReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailReloadVersion, setDetailReloadVersion] = useState(0);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [mutationNeedsRefreshId, setMutationNeedsRefreshId] = useState<string | null>(null);
  const [mutationSubmitting, setMutationSubmitting] = useState(false);
  const mutationInFlight = useRef(false);
  const refreshAfterMutation = useRef(false);
  const mutationNeedsRefreshIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    void getAdminReports(toAdminReportsQuery({ page: pageNumber, limit: 20, status, targetType }), controller.signal).then((page) => {
      if (!active) return;
      setReports(page.items.map(mapAdminReport));
      setTotal(page.total);
      setTotalPages(page.totalPages);
      refreshAfterMutation.current = false;
    }).catch((error: unknown) => {
      if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
      setLoadError(refreshAfterMutation.current
        ? "The status was saved by the server, but this list could not be refreshed. Retry loading to sync the current page."
        : error instanceof Error ? error.message : "Could not load reports.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [pageNumber, reloadVersion, status, targetType]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const controller = new AbortController();
    void getAdminReportDetails(selectedId, controller.signal).then((record) => {
      if (active) {
        setSelectedReport(mapAdminReport(record));
        if (mutationNeedsRefreshIdRef.current === record.id) {
          mutationNeedsRefreshIdRef.current = null;
          setMutationNeedsRefreshId(null);
          setActionError("");
        }
      }
    }).catch((error: unknown) => {
      if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
      setDetailError(error instanceof Error ? error.message : "Could not load report details.");
    }).finally(() => {
      if (active) setDetailLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [detailReloadVersion, selectedId]);

  const filtered = useMemo(() => filterAndSortReports(reports, { query, sortOrder } satisfies ReportFilterCriteria), [query, reports, sortOrder]);
  const hasFilters = Boolean(query.trim()) || status !== "All statuses" || targetType !== "All types";

  function resetFilters() {
    setQuery("");
    setStatus("All statuses");
    setTargetType("All types");
    setSortOrder("newest");
    if (pageNumber !== 1 || status !== "All statuses" || targetType !== "All types") {
      setIsLoading(true);
      setLoadError("");
      setPageNumber(1);
    }
  }

  function updateStatus(next: ReportStatus | "All statuses") {
    setStatus(next);
    setPageNumber(1);
    setIsLoading(true);
    setLoadError("");
  }

  function updateTargetType(next: AdminReportTargetType | "All types") {
    setTargetType(next);
    setPageNumber(1);
    setIsLoading(true);
    setLoadError("");
  }

  function goToPage(next: number) {
    if (next < 1 || next > totalPages || next === pageNumber) return;
    setPageNumber(next);
    setIsLoading(true);
    setLoadError("");
  }

  function openReport(id: string) {
    setSelectedReport(null);
    setDetailError("");
    setActionError("");
    setDetailLoading(true);
    setSelectedId(id);
  }

  function closeReport() {
    setSelectedId(null);
    setSelectedReport(null);
    setDetailError("");
    setDetailLoading(false);
    setActionError("");
  }

  function retryReportDetails() {
    setDetailLoading(true);
    setDetailError("");
    setSelectedReport(null);
    setDetailReloadVersion((version) => version + 1);
  }

  async function saveReportStatus(nextStatus: ReportStatus, notes: string): Promise<boolean> {
    if (!selectedReport || mutationInFlight.current) return false;
    mutationInFlight.current = true;
    setMutationSubmitting(true);
    setActionError("");
    try {
      const updated = await updateAdminReportStatus(selectedReport.id, {
        status: nextStatus.toUpperCase() as AdminReportStatus,
        ...(notes.trim() ? { resolutionNotes: notes } : {}),
      });
      setSelectedReport(mapAdminReport(updated));
      mutationNeedsRefreshIdRef.current = null;
      setMutationNeedsRefreshId(null);
      setNotice(`Report status saved as ${nextStatus} by the server.`);
      refreshAfterMutation.current = true;
      setIsLoading(true);
      setLoadError("");
      setReloadVersion((version) => version + 1);
      return true;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The report update could not be confirmed.");
      if (error instanceof AdminReportsApiError && error.outcomeUnknown) {
        mutationNeedsRefreshIdRef.current = selectedReport.id;
        setMutationNeedsRefreshId(selectedReport.id);
      }
      return false;
    } finally {
      mutationInFlight.current = false;
      setMutationSubmitting(false);
    }
  }

  function reconcileUncertainMutation() {
    if (!selectedId) return;
    setDetailLoading(true);
    setDetailError("");
    setSelectedReport(null);
    setLoadError("");
    setIsLoading(true);
    setDetailReloadVersion((version) => version + 1);
    setReloadVersion((version) => version + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader description={ui("Review reports returned by the Admin API. Reporter profiles and target labels are not included in the current response.")} eyebrow="Trust and safety · Live API" title={ui("Reports")} />
      {notice ? <p aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{notice}</p> : null}
      {loadError ? <Card className="flex flex-col gap-3 border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"><p aria-live="assertive" className="text-sm text-rose-800" role="alert">{ui(loadError)}</p><Button onClick={() => { setIsLoading(true); setLoadError(""); setReloadVersion((version) => version + 1); }} size="sm" variant="secondary">{ui("Retry loading")}</Button></Card> : null}
      <Card as="div" padding="sm" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1fr)_repeat(3,minmax(8rem,0.55fr))_auto]">
        <label className="relative block min-w-0"><span className="sr-only">{ui("Search current report page")}</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setQuery(event.target.value)} placeholder={ui("Search this page")} type="search" value={query} /></label>
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{ui("Status")}</span><select className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => updateStatus(event.target.value as ReportStatus | "All statuses")} value={status}>{(["All statuses", "Open", "Reviewing", "Resolved", "Dismissed"] as const).map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{ui("Report type")}</span><select className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => updateTargetType(event.target.value as AdminReportTargetType | "All types")} value={targetType}><option value="All types">{ui("All types")}</option><option value="JOB">{ui("Job")}</option><option value="COMPANY">{ui("Company")}</option><option value="USER">{ui("User")}</option></select></label>
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{ui("Sort by date")}</span><select className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setSortOrder(event.target.value as ReportSortOrder)} value={sortOrder}><option value="newest">{ui("Newest first")}</option><option value="oldest">{ui("Oldest first")}</option></select></label>
        <div className="flex items-end"><Button className="w-full sm:w-auto" disabled={!hasFilters && sortOrder === "newest"} icon={<X size={16} aria-hidden="true" />} onClick={resetFilters} variant="secondary">{ui("Reset filters")}</Button></div>
      </Card>
      <div aria-live="polite" role="status"><h2 className="font-semibold text-slate-950">{ui("Community reports")}</h2><p className="mt-1 text-sm text-slate-500">{isLoading ? ui("Loading report records...") : ui("Showing {0} of {1} reports on page {2} ({3} matching reports total)", filtered.length, reports.length, pageNumber, total)}</p><p className="mt-1 text-xs text-slate-500">{ui("Status and type filters are server-side. Search and date ordering apply to the current page because the API does not expose search or sort parameters.")}</p></div>
      {isLoading ? <Card aria-live="polite" className="py-12 text-center" role="status"><p className="text-sm text-slate-600">{ui("Loading reports...")}</p></Card> : loadError ? null : !reports.length && !hasFilters ? <EmptyReports /> : filtered.length ? <ReportResults onView={(report) => openReport(report.id)} reports={filtered} /> : <Card className="py-12 text-center"><Flag className="mx-auto size-10 text-slate-400" aria-hidden="true" /><h3 className="mt-4 text-lg font-semibold text-slate-950">{ui("No matching reports on this page")}</h3><p className="mt-2 text-sm text-slate-600">{ui("Adjust the search or reset filters to see reports.")}</p><Button className="mt-4" disabled={!hasFilters && sortOrder === "newest"} onClick={resetFilters} variant="secondary">{ui("Reset filters")}</Button></Card>}
      {!isLoading && !loadError && totalPages > 1 ? <nav aria-label={ui("Report pages")} className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{ui("Page")} {pageNumber} {ui("of")} {totalPages}</p><div className="flex gap-2"><Button disabled={pageNumber <= 1} onClick={() => goToPage(pageNumber - 1)} variant="secondary">{ui("Previous")}</Button><Button disabled={pageNumber >= totalPages} onClick={() => goToPage(pageNumber + 1)} variant="secondary">{ui("Next")}</Button></div></nav> : null}

      {selectedId ? detailLoading ? <ReportDialogState title={ui("Loading report details")} onClose={closeReport}><p role="status">{ui("Loading report details...")}</p></ReportDialogState> : detailError ? <ReportDialogState title={ui("Report details unavailable")} onClose={closeReport}><p aria-live="assertive" className="text-sm text-rose-700" role="alert">{ui(detailError)}</p><div className="mt-5 flex justify-end gap-2"><Button onClick={closeReport} variant="secondary">{ui("Close")}</Button><Button onClick={retryReportDetails} variant="primary">{ui("Retry")}</Button></div></ReportDialogState> : selectedReport ? <ReportDetailsDialog actionError={actionError} clearActionError={() => setActionError("")} isSaving={mutationSubmitting} mutationOutcomeUnknown={mutationNeedsRefreshId === selectedReport.id} onReconcile={reconcileUncertainMutation} onChangeStatus={saveReportStatus} onClose={closeReport} report={selectedReport} /> : null : null}
    </div>
  );
}

function ReportResults({ reports, onView }: { reports: AdminReport[]; onView: (report: AdminReport) => void }) {
  const ui = useUiCopy();
  return <>
    <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:block">
      <table className="w-full min-w-[960px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-semibold">{ui("Report ID")}</th><th className="px-4 py-3 font-semibold">{ui("Target type")}</th><th className="px-4 py-3 font-semibold">{ui("Target ID / reason")}</th><th className="px-4 py-3 font-semibold">{ui("Reporter ID")}</th><th className="px-4 py-3 font-semibold">{ui("Submitted")}</th><th className="px-4 py-3 font-semibold">{ui("Status")}</th><th className="px-4 py-3 text-right font-semibold">{ui("Action")}</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{reports.map((report) => <tr key={report.id} className="align-top"><td className="whitespace-nowrap px-4 py-4 font-medium text-slate-700">{report.id}</td><td className="px-4 py-4">{report.targetType}</td><td className="max-w-64 px-4 py-4"><p className="break-all font-medium text-slate-900">{report.targetLabel}</p><p className="mt-1 line-clamp-2 text-xs text-slate-500">{report.reason}</p></td><td className="max-w-48 break-all px-4 py-4 text-slate-700">{report.reporter}</td><td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(report.submittedAt)}</td><td className="px-4 py-4"><ReportStatusBadge status={report.status} /></td><td className="px-4 py-4 text-right"><Button aria-label={ui("View report {0}", report.id)} onClick={() => onView(report)} size="sm" variant="secondary">{ui("View details")}</Button></td></tr>)}</tbody>
      </table>
    </div>
    <div className="grid gap-3 lg:hidden">{reports.map((report) => <ReportRow key={report.id} onView={() => onView(report)} report={report} />)}</div>
  </>;
}

function EmptyReports() {
  const ui = useUiCopy();
  return <Card className="py-12 text-center"><Flag className="mx-auto size-10 text-slate-400" aria-hidden="true" /><h3 className="mt-4 text-lg font-semibold text-slate-950">{ui("No reports to review")}</h3><p className="mt-2 text-sm text-slate-600">{ui("The Admin API returned no reports.")}</p></Card>;
}

function ReportRow({ report, onView }: { report: AdminReport; onView: () => void }) {
  const ui = useUiCopy();
  return (
    <Card as="article" padding="md" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><ShieldAlert size={18} /></span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-medium text-slate-500">{report.id}</span><ReportStatusBadge status={report.status} /></div>
          <h3 className="mt-1 font-semibold text-slate-950">{report.targetLabel}</h3>
          <p className="mt-1 text-sm text-slate-600">{report.reason} <span aria-hidden="true">·</span> {report.targetType}</p>
          <p className="mt-1 break-all text-xs text-slate-500">{ui("Reporter ID:")} {report.reporter}</p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-400"><CalendarDays size={13} />{formatDate(report.submittedAt)}</p>
        </div>
      </div>
      <Button aria-label={ui("View report {0}", report.id)} className="w-full shrink-0 sm:w-auto" onClick={onView} size="sm" variant="secondary">{ui("View report")}</Button>
    </Card>
  );
}

function ReportDetailsDialog({ report, onClose, onChangeStatus, actionError, clearActionError, mutationOutcomeUnknown, onReconcile, isSaving }: { report: AdminReport; onClose: () => void; onChangeStatus: (status: ReportStatus, notes: string) => Promise<boolean>; actionError: string; clearActionError: () => void; mutationOutcomeUnknown: boolean; onReconcile: () => void; isSaving: boolean }) {
  const ui = useUiCopy();
  const [action, setAction] = useState<ReportStatus | null>(null);
  const history = Array.isArray(report.history) ? report.history.filter((entry) => entry && typeof entry === "object") : [];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4" onClick={onClose}>
      <Modal onClose={() => { if (!isSaving) onClose(); }} aria-labelledby="report-detail-title" aria-modal="true" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7" onClick={(event) => event.stopPropagation()} role="dialog">
        <div className="flex flex-wrap items-center gap-2"><ReportStatusBadge status={report.status} /><span className="text-xs text-slate-500">{ui("Report")} {report.id} {ui("· Submitted")} {formatDate(report.submittedAt)}</span></div>
        <h2 className="mt-3 text-xl font-semibold text-slate-950" id="report-detail-title">{report.targetLabel}</h2>
        <p className="mt-1 text-sm text-slate-600">{report.targetType} {ui("report ·")} {report.reason}</p>
        <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2"><Detail label={ui("Reporter ID")} value={report.reporter} /><Detail label={ui("Target ID")} value={report.targetLabel} /><Detail label={ui("Submitted")} value={formatDate(report.submittedAt)} /><Detail label={ui("Current status")} value={report.status} /></div>
        <div className="mt-5"><h3 className="text-sm font-semibold text-slate-900">{ui("Reason")}</h3><p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{report.reason}</p><p className="mt-2 text-xs text-slate-500">{ui("The report API does not return separate detail text.")}</p></div>
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">{ui("Handling history")}</h3>
          {history.length ? <ol className="mt-3 space-y-3">{history.map((entry, index) => <li className="flex gap-3" key={`${entry.status}-${entry.date}-${index}`}><span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" /><div><p className="text-sm font-medium text-slate-800">{entry.status} <span className="font-normal text-slate-400">· {formatDate(entry.date)}</span></p><p className="mt-0.5 text-xs text-slate-600">{entry.note}</p></div></li>)}</ol> : <p className="mt-3 text-sm text-slate-500">{ui("No handling history is available.")}</p>}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button disabled={isSaving} onClick={onClose} variant="secondary">{ui("Close")}</Button>
          {getReportStatusChoices(report.status.toUpperCase() as AdminReportStatus).map((status) => { const label = reportStatusLabels[status]; return <Button disabled={isSaving} key={status} onClick={() => { clearActionError(); setAction(label); }} variant={status === "DISMISSED" ? "danger" : "primary"}>{ui("Set")} {ui(label)}</Button>; })}
        </div>
      </Modal>
      {action ? <AdminActionDialog confirmDisabled={mutationOutcomeUnknown} confirmLabel={`Set ${action}`} description={ui("The Admin API will update report {0} from {1} to {2}.", report.id, report.status, action)} feedbackMessage={actionError || undefined} onCancel={() => setAction(null)} onConfirm={async (notes) => { if (await onChangeStatus(action, notes)) setAction(null); }} onSecondaryAction={mutationOutcomeUnknown ? onReconcile : undefined} secondaryActionLabel={mutationOutcomeUnknown ? "Refresh status before retrying" : undefined} processingLabel="Saving..." reasonLabel="Audit notes (optional)" reasonPlaceholder="Add an optional note for this status update..." showReason title={ui("Confirm report status change")} tone={action === "Dismissed" ? "danger" : "primary"} /> : null}
    </div>
  );
}

function ReportDialogState({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"><Modal aria-labelledby="report-detail-state-title" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClose={onClose} role="dialog"><h2 className="text-lg font-semibold text-slate-950" id="report-detail-state-title">{title}</h2><div className="mt-3 text-sm text-slate-600">{children}</div></Modal></div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  const ui = useUiCopy(); return <div><p className="text-xs text-slate-500">{ui(label)}</p><p className="mt-1 font-medium text-slate-800">{value}</p></div>; }
function ReportStatusBadge({ status }: { status: ReportStatus }) { const tone: StatusTone = status === "Open" ? "warning" : status === "Reviewing" ? "info" : status === "Resolved" ? "success" : "neutral"; return <StatusBadge tone={tone}>{status}</StatusBadge>; }
function formatDate(value: string) { if (typeof value !== "string") return "Date unavailable"; const timestamp = Date.parse(value.length === 10 ? `${value}T00:00:00Z` : value); return Number.isFinite(timestamp) ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(timestamp) : "Date unavailable"; }

export { ReportManagementPage };
