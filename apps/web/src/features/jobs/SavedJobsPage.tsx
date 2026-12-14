import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookmarkSimple, MapPin } from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useI18n } from "../../shared/i18n";
import { SavedJobButton } from "./SavedJobButton";
import { CompareJobToggleButton } from "./CompareJobToggleButton";
import {
  getSavedJobs,
  type SavedJobsPage as SavedJobsResult,
} from "./savedJobsApi";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "./jobSearchState";
import { CompanyAvatar } from "../companies/CompanyBrandElements";
import { companyProfileUrl } from "../companies/publicCompanyApi";
import { StudentJobApplicationAction } from "../student/applications/StudentJobApplicationAction";

export function SavedJobsPage() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SavedJobsResult | null>(null);
  const [loadedPage, setLoadedPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const busy = loadedPage !== page || loadedPage === 0;

  useEffect(() => {
    const controller = new AbortController();
    void getSavedJobs(page, 9, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, response.meta.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "Saved jobs could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedPage(page);
      });
    return () => controller.abort();
  }, [page, attempt]);

  function retry() {
    setError("");
    setLoadedPage(0);
    setAttempt((value) => value + 1);
  }

  function goToPage(nextPage: number) {
    setError("");
    setPage(nextPage);
  }

  function handleSavedChange(jobId: string, isSaved: boolean) {
    if (isSaved) return;
    setError("");
    setLoadedPage(0);
    setAttempt(value => value + 1);
    if (result && result.data.length === 1 && result.meta.total > 1 && page > 1)
      setPage((value) => value - 1);
    setResult((current) => {
      if (!current) return current;
      const data = current.data.filter((job) => job.id !== jobId);
      const total = Math.max(
        0,
        current.meta.total - (data.length < current.data.length ? 1 : 0),
      );
      return {
        ...current,
        data,
        meta: {
          ...current.meta,
          total,
          totalPages: Math.ceil(total / current.meta.pageSize),
        },
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="cm-badge cm-badge--warning text-[11px] uppercase tracking-[0.12em]">
          <BookmarkSimple size={13} weight="duotone" aria-hidden="true" />
          {tx("Saved shortlist", "Danh sách đã lưu")}
        </p>
        <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
          {tx("Saved jobs", "Việc làm đã lưu")}
        </h1>
        <p className="mt-2.5 leading-7 text-[var(--cm-muted)]">
          {tx(
            "Keep track of published opportunities you may want to apply for.",
            "Theo dõi các cơ hội việc làm bạn quan tâm để ứng tuyển bất cứ lúc nào.",
          )}
        </p>
      </div>

      {busy && (
        <p role="status" className="text-sm font-medium text-[var(--cm-muted)]">
          {tx("Loading saved jobs…", "Đang tải việc làm đã lưu…")}
        </p>
      )}
      {error && (
        <Card>
          <p role="alert" className="font-medium text-rose-700">
            {ui(error)}
          </p>
          <Button className="mt-4" variant="secondary" onClick={retry}>
            {tx("Try again", "Thử lại")}
          </Button>
        </Card>
      )}
      {!busy && !error && result && !result.data.length && (
        <Card>
          <h3 className="text-lg font-semibold text-[var(--cm-ink)]">
            {tx("No saved jobs yet", "Chưa có việc làm nào được lưu")}
          </h3>
          <p className="mt-2 text-sm text-[var(--cm-muted)]">
            {tx(
              "Save an opportunity to keep it here for later.",
              "Lưu các vị trí bạn quan tâm để tiện theo dõi và ứng tuyển sau.",
            )}
          </p>
          <a className="action-link mt-4" href="/student?section=jobs">
            {tx("Find jobs", "Tìm việc làm")} <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </Card>
      )}
      {!busy && !error && result && result.data.length > 0 && (
        <>
          <p role="status" className="text-sm font-semibold text-[var(--cm-muted)]">
            {tx(
              `${result.meta.total} saved ${result.meta.total === 1 ? "job" : "jobs"}`,
              `${result.meta.total} việc làm đã lưu`,
            )}
          </p>
          <div className="grid gap-5 lg:grid-cols-2">
            {result.data.map((job) => (
              <Card key={job.id} as="article" interactive className="flex min-w-0 flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CompanyAvatar
                      name={job.company.name}
                      logoUrl={job.company.logoUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      {job.company.id ? (
                        <a
                          href={companyProfileUrl(job.company.id, true)}
                          className="block truncate text-sm font-bold text-[var(--cm-accent)] hover:underline"
                        >
                          {job.company.name}
                        </a>
                      ) : (
                        <p className="truncate text-sm font-bold text-[var(--cm-accent)]">
                          {job.company.name}
                        </p>
                      )}
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[var(--cm-muted)]">
                        <MapPin aria-hidden="true" size={13} className="shrink-0" />
                        <span className="truncate">
                          {job.location || tx("Location not specified", "Chưa rõ địa điểm")}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide ${
                    job.workMode === "REMOTE"
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                      : job.workMode === "HYBRID"
                        ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300"
                        : "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300"
                  }`}>
                    {job.workMode === "REMOTE"
                      ? tx("REMOTE", "Từ xa")
                      : job.workMode === "HYBRID"
                        ? tx("HYBRID", "Linh hoạt")
                        : tx("ONSITE", "Tại văn phòng")}
                  </span>
                </div>
                <h3 className="text-lg font-bold leading-snug tracking-tight text-[var(--cm-ink)]">
                  <a
                    className="transition hover:text-[var(--cm-accent)]"
                    href={jobSearchUrl(
                      true,
                      { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
                      job.id,
                    )}
                  >
                    {job.title}
                  </a>
                </h3>
                <div className="mt-auto space-y-3 border-t border-[var(--cm-border)] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <a
                      className="action-link"
                      href={jobSearchUrl(
                        true,
                        { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
                        job.id,
                      )}
                    >
                      {tx("View job", "Xem chi tiết")} <ArrowUpRight aria-hidden="true" size={15} />
                    </a>
                    <div className="flex flex-wrap items-center gap-2">
                      <CompareJobToggleButton
                        jobId={job.id}
                        title={job.title}
                        companyName={job.company.name}
                      />
                      <SavedJobButton
                        jobId={job.id}
                        size="sm"
                        onSavedChange={(isSaved) =>
                          handleSavedChange(job.id, isSaved)
                        }
                      />
                    </div>
                  </div>
                  <StudentJobApplicationAction
                    jobId={job.id}
                    jobTitle={job.title}
                  />
                </div>
              </Card>
            ))}
          </div>
          {result.meta.totalPages > 1 && (
            <nav
              aria-label={tx("Saved job pages", "Phân trang việc làm đã lưu")}
              className="flex flex-wrap items-center gap-4 pt-2"
            >
              <Button
                variant="secondary"
                disabled={busy || page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                {tx("Previous", "Trang trước")}
              </Button>
              <span className="text-sm font-medium text-[var(--cm-muted)]">
                {tx(
                  `Page ${result.meta.page} of ${result.meta.totalPages}`,
                  `Trang ${result.meta.page} / ${result.meta.totalPages}`,
                )}
              </span>
              <Button
                variant="secondary"
                disabled={busy || page >= result.meta.totalPages}
                onClick={() => goToPage(page + 1)}
              >
                {tx("Next", "Trang sau")}
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
