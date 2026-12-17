import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useState } from "react";
import { Activity, ArrowRight, BriefcaseBusiness, Building2, CircleAlert, ClipboardCheck, Users } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { getAdminDashboardMetrics } from "../dashboard/adminDashboardApi";
import { getDashboardMetricCards } from "../dashboard/dashboardMetrics";
import type { AdminDashboardMetrics } from "../dashboard/types";
import { mapDashboardActivities } from "../dashboard/dashboardSummary";
import type { AdminSection } from "../types";

type AdminDashboardProps = {
  onNavigate: (section: AdminSection) => void;
};

function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const ui = useUiCopy();
  const [metricState, setMetricState] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; data: AdminDashboardMetrics }
  >({ status: "loading" });
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void getAdminDashboardMetrics(controller.signal)
      .then((data) => {
        if (active) setMetricState({ status: "success", data });
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
        setMetricState({
          status: "error",
          message: error instanceof Error
            ? error.message
            : "Could not load platform metrics.",
        });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [retryVersion]);

  return (
    <div className="min-w-0 space-y-7 sm:space-y-8">
      <PageHeader
        description={ui("A quick view of platform activity, onboarding, and content that needs attention.")}
        eyebrow="Platform operations"
        title={ui("Admin dashboard")}
      />

      {metricState.status === "loading" ? (
        <Card aria-busy="true" aria-label={ui("Platform statistics")} className="py-8 text-center">
          <p role="status" className="text-sm text-slate-600">{ui("Loading live platform metrics...")}</p>
        </Card>
      ) : metricState.status === "error" ? (
        <Card aria-label={ui("Platform statistics")} className="flex flex-col gap-3 border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-rose-800">{ui("Platform metrics could not be loaded:")} {metricState.message}</p>
          <button className="min-h-10 rounded-lg border border-rose-300 px-3 text-sm font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700" onClick={() => { setMetricState({ status: "loading" }); setRetryVersion((version) => version + 1); }} type="button">{ui("Retry")}</button>
        </Card>
      ) : (
        <section aria-label={ui("Platform statistics")} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
          {getDashboardMetricCards(metricState.data).map((metric) => (
            <Metric
              key={metric.key}
              icon={metric.key === "pending-companies" ? <Building2 /> : metric.key === "published-jobs" ? <BriefcaseBusiness /> : metric.key === "pending-jobs" ? <ClipboardCheck /> : metric.key === "open-reports" ? <CircleAlert /> : <Users />}
              label={metric.label}
              value={metric.value}
              note={metric.note}
              tone={metric.tone}
              onClick={metric.destination ? () => onNavigate(metric.destination!) : undefined}
            />
          ))}
        </section>
      )}

      {metricState.status === "success" ? (
        <>
          <ReportAnalyticsPanel metrics={metricState.data} onNavigate={onNavigate} />
          <div className="grid min-w-0 gap-5 2xl:grid-cols-[1.15fr_.85fr]">
            <Card className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2"><ClipboardCheck className="text-emerald-700" size={18} /><h2 className="font-semibold text-slate-950">{ui("Job approval overview")}</h2></div>
                  <p className="mt-1 text-sm text-slate-500">{ui("Aggregate counts from the Admin metrics API")}</p>
                </div>
                <button className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950" onClick={() => onNavigate("Job moderation")} type="button">{ui("Review queue")} <ArrowRight size={15} /></button>
              </div>
              <div className="mt-6 grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                <StatusCount label={ui("Pending approval")} count={metricState.data.jobs.pendingApproval} tone="warning" />
                <StatusCount label={ui("Published")} count={metricState.data.jobs.published} tone="success" />
                <StatusCount label={ui("Rejected")} count={metricState.data.jobs.rejected} tone="neutral" />
              </div>
              {metricState.data.jobs.pendingApproval === 0 ? <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{ui("The API reports no jobs awaiting approval.")}</p> : null}
            </Card>

            <Card aria-labelledby="recent-activity-title" className="min-w-0">
              <div className="flex items-center gap-2"><Activity className="text-emerald-700" size={18} /><h2 className="font-semibold text-slate-950" id="recent-activity-title">{ui("Recent activity")}</h2></div>
              <p className="mt-1 text-sm text-slate-500">{ui("Latest audit records returned by the Admin API")}</p>
              {metricState.data.recentActivities.length ? (
                <ol aria-label={ui("Latest audit events")} className="mt-5 space-y-4">
                  {mapDashboardActivities(metricState.data.recentActivities).map((activity) => (
                    <li className="flex items-start gap-3" key={activity.id}>
                      <span className="mt-1 size-2.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">{activity.title}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{activity.detail}</p>
                      </div>
                      <time className="shrink-0 text-xs text-slate-400" dateTime={activity.createdAt}>{formatDate(activity.createdAt)}</time>
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{ui("The API returned no recent activity.")}</p>}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function ReportAnalyticsPanel({ metrics, onNavigate }: { metrics: AdminDashboardMetrics; onNavigate: (section: AdminSection) => void }) {
  const ui = useUiCopy();
  const reportMetrics = [
    { label: "Total reports", value: metrics.reports.total, detail: "All reports" },
    { label: "Open", value: metrics.reports.open, detail: "Awaiting review" },
    { label: "Reviewing", value: metrics.reports.reviewing, detail: "Under review" },
    { label: "Resolved", value: metrics.reports.resolved, detail: "Marked resolved" },
    { label: "Dismissed", value: metrics.reports.dismissed, detail: "Closed without action" },
  ];
  const statuses = [
    { label: "Open", count: metrics.reports.open, tone: "bg-amber-500" },
    { label: "Reviewing", count: metrics.reports.reviewing, tone: "bg-sky-500" },
    { label: "Resolved", count: metrics.reports.resolved, tone: "bg-emerald-600" },
    { label: "Dismissed", count: metrics.reports.dismissed, tone: "bg-slate-500" },
  ];

  return (
    <section aria-labelledby="report-analytics-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-semibold text-slate-950" id="report-analytics-title">{ui("Report analytics")}</h2><p className="mt-1 text-sm text-slate-500">{ui("Aggregate counts returned by the Admin metrics API")}</p></div>
        <button className="text-sm font-semibold text-emerald-800 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600" onClick={() => onNavigate("Reports")} type="button">{ui("Open report triage")} <ArrowRight aria-hidden="true" className="ml-1 inline" size={15} /></button>
      </div>
      <div aria-label={ui("Report metrics")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {reportMetrics.map((metric) => <Card as="article" key={metric.label} padding="sm"><p className="text-xs font-semibold text-slate-600 sm:text-sm">{ui(metric.label)}</p><p className="mt-3 text-2xl font-semibold tabular-nums text-slate-950">{metric.value}</p><p className="mt-1 text-xs text-slate-500">{ui(metric.detail)}</p></Card>)}
      </div>
      <div className="grid gap-4">
        <Card aria-label={ui("Report status distribution")}>
          <h3 className="font-semibold text-slate-950">{ui("Status distribution")}</h3>
          <p className="mt-1 text-sm text-slate-500">{ui("Report count by current handling status")}</p>
          <div className="mt-5 space-y-4">{statuses.map(({ count, label, tone }) => <DistributionBar count={count} key={label} label={label} max={metrics.reports.total} tone={tone} />)}</div>
        </Card>
      </div>
    </section>
  );
}

function DistributionBar({ count, label, max, tone }: { count: number; label: string; max: number; tone: string }) {
  const ui = useUiCopy();
  const percent = max > 0 ? Math.round((count / max) * 100) : 0;
  return <div>
    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-slate-700">{ui(label)}</span><span className="tabular-nums text-slate-600">{count} <span className="text-slate-400">({percent}%)</span></span></div>
    <div aria-label={ui("{0}: {1} of {2} reports ({3}%)", label, count, max, percent)} aria-valuemax={max} aria-valuemin={0} aria-valuenow={count} className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar"><div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} /></div>
  </div>;
}

function Metric({ icon, label, value, note, tone, onClick }: { icon: React.ReactNode; label: string; value: number; note: string; tone: "slate" | "violet" | "sky" | "emerald" | "amber" | "rose"; onClick?: () => void }) {
  const ui = useUiCopy();
  const toneClasses = {
    slate: "bg-slate-100 text-slate-600",
    violet: "bg-violet-100 text-violet-700",
    sky: "bg-sky-100 text-sky-700",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    rose: "bg-rose-100 text-rose-700",
  };
  const content = (
    <Card as="div" padding="sm" className="h-full transition hover:-translate-y-0.5 hover:shadow-md">
      <span className={`grid size-9 place-items-center rounded-xl ${toneClasses[tone]}`} aria-hidden="true">{icon}</span>
      <p className="mt-4 text-2xl font-semibold tabular-nums text-slate-950">{value}</p>
      <p className="mt-1 text-xs font-semibold text-slate-600 sm:text-sm">{ui(label)}</p>
      <p className="mt-1 line-clamp-1 text-[11px] text-slate-400 sm:text-xs">{note}</p>
    </Card>
  );
  return onClick ? (
    <button className="rounded-2xl text-left outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20" onClick={onClick} type="button">
      {content}
    </button>
  ) : content;
}

function StatusCount({ label, count, tone }: { label: string; count: number; tone: "warning" | "success" | "danger" | "neutral" }) {
  const ui = useUiCopy();
  return <div className="rounded-xl bg-slate-50 p-3"><StatusBadge tone={tone}>{ui(label)}</StatusBadge><p className="mt-3 text-xl font-semibold tabular-nums text-slate-950">{count}</p></div>;
}

function formatDate(value: string) { if (typeof value !== "string") return "Date unavailable"; const timestamp = Date.parse(value.length === 10 ? `${value}T00:00:00Z` : value); return Number.isFinite(timestamp) ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(timestamp) : "Date unavailable"; }

export { AdminDashboard };
