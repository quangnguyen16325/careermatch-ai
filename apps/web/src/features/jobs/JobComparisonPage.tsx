import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookmarkSimple,
  CheckCircle,
  CircleNotch,
  Lightbulb,
  MapPin,
  Scales,
  ShieldCheck,
  Sparkle,
  Target,
  Trash,
  Trophy,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useI18n } from "../../shared/i18n";
import { CompanyAvatar } from "../companies/CompanyBrandElements";
import { companyProfileUrl } from "../companies/publicCompanyApi";
import { getAiStatus, type AiEngineStatus } from "../student/api/analysisApi";
import { StudentJobApplicationAction } from "../student/applications/StudentJobApplicationAction";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "./jobSearchState";
import { MAX_COMPARE_JOBS, useJobCompare } from "./JobCompareContext";
import {
  compareJobs,
  requestJobComparisonAiAdvice,
  type ComparedJob,
  type JobComparisonAiAdvice,
  type JobComparisonData,
} from "./jobComparisonApi";

const CONSENT_STORAGE_KEY = "careermatch:student:ai-external-consent";

function readStoredConsent(): boolean {
  try {
    return window.sessionStorage.getItem(CONSENT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function formatWorkMode(
  workMode: string | null,
  tx: (en: string, vi: string) => string,
) {
  if (!workMode) return tx("Not specified", "Chưa công bố");
  const normalized = workMode.toUpperCase();
  if (normalized === "REMOTE") return tx("Remote", "Từ xa");
  if (normalized === "HYBRID") return tx("Hybrid", "Linh hoạt (Hybrid)");
  if (normalized === "ONSITE") return tx("Onsite", "Tại văn phòng");
  return workMode;
}

export function JobComparisonPage({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const { tx, locale } = useI18n();
  const compare = useJobCompare();
  const selectedJobs = compare?.selectedJobs ?? [];
  const jobIdsKey = selectedJobs.map((job) => job.id).join(",");
  const jobIds = useMemo(
    () => (jobIdsKey ? jobIdsKey.split(",") : []),
    [jobIdsKey],
  );

  const [data, setData] = useState<JobComparisonData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiStatus, setAiStatus] = useState<AiEngineStatus | null>(null);
  const [consent, setConsent] = useState<boolean>(readStoredConsent);
  const [advice, setAdvice] = useState<JobComparisonAiAdvice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState("");

  useEffect(() => {
    void getAiStatus()
      .then((status) => setAiStatus(status))
      .catch(() => setAiStatus(null));
  }, []);

  useEffect(() => {
    setAdvice(null);
    setAdviceError("");
    if (jobIds.length < 2) {
      setData(null);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    void compareJobs(jobIds, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) {
          setData(response);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : tx(
                  "Unable to load job comparison right now.",
                  "Không thể tải dữ liệu so sánh lúc này.",
                ),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [jobIds, tx]);

  function handleConsentChange(checked: boolean) {
    setConsent(checked);
    try {
      window.sessionStorage.setItem(CONSENT_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleRunAiComparison() {
    if (jobIds.length < 2) return;
    if (aiStatus?.requiresExternalConsent && !consent) {
      setAdviceError(
        tx(
          `Enable "Allow external AI comparison (${aiStatus.provider})" to generate personalized priority ranking.`,
          `Hãy tick đồng ý "Cho phép AI xử lý bên ngoài (${aiStatus.provider})" trước khi phân tích.`,
        ),
      );
      return;
    }

    setAdviceLoading(true);
    setAdviceError("");
    try {
      const result = await requestJobComparisonAiAdvice(
        jobIds,
        consent,
        locale,
      );
      setAdvice(result);
    } catch (cause: unknown) {
      setAdviceError(
        cause instanceof Error
          ? cause.message
          : tx(
              "AI comparison advice is temporarily unavailable.",
              "Tạm thời chưa thể lấy phân tích so sánh từ AI.",
            ),
      );
    } finally {
      setAdviceLoading(false);
    }
  }

  const jobsById = useMemo(() => {
    const map = new Map<string, ComparedJob>();
    for (const job of data?.jobs ?? []) {
      map.set(job.id, job);
    }
    return map;
  }, [data]);

  const analysisByJobId = useMemo(() => {
    const map = new Map<
      string,
      JobComparisonAiAdvice["jobAnalyses"][number]
    >();
    for (const item of advice?.jobAnalyses ?? []) {
      map.set(item.jobId, item);
    }
    return map;
  }, [advice]);

  const rankByJobId = useMemo(() => {
    const map = new Map<
      string,
      JobComparisonAiAdvice["recommendedOrder"][number]
    >();
    for (const item of advice?.recommendedOrder ?? []) {
      map.set(item.jobId, item);
    }
    return map;
  }, [advice]);

  const goTo = (section: string) => {
    if (onNavigate) {
      onNavigate(`/student?section=${section}`);
    } else {
      window.location.assign(`/student?section=${section}`);
    }
  };

  const gridColsClass =
    (data?.jobs.length ?? jobIds.length) >= 3
      ? "grid-cols-1 lg:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="cm-badge cm-badge--success text-[11px] uppercase tracking-[0.12em]">
            <Scales size={13} weight="duotone" aria-hidden="true" />
            {tx("AI Job Comparison", "AI So sánh công việc")}
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
            {tx("Compare job opportunities", "So sánh các công việc đã chọn")}
          </h1>
          <p className="mt-2 max-w-2xl leading-7 text-[var(--cm-muted)]">
            {tx(
              "Review compensation, work mode, skill alignment, and advisory AI recommendations side by side before deciding where to apply first.",
              "So sánh trực tiếp mức lương, hình thức làm việc, độ khớp kỹ năng và nhận gợi ý thứ tự ưu tiên ứng tuyển từ AI theo mục tiêu nghề nghiệp của bạn.",
            )}
          </p>
        </div>

        {selectedJobs.length > 0 && compare && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={compare.clearJobs}
          >
            <Trash size={14} weight="duotone" aria-hidden="true" />
            {tx("Clear selection", "Xóa tất cả")}
          </Button>
        )}
      </div>

      {jobIds.length < 2 ? (
        <Card className="space-y-4 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <Scales size={26} weight="duotone" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-[var(--cm-ink)]">
              {tx(
                `Select 2 to ${MAX_COMPARE_JOBS} jobs to compare`,
                `Chọn từ 2 đến ${MAX_COMPARE_JOBS} việc làm để so sánh`,
              )}
            </h2>
            <p className="mx-auto max-w-md text-sm text-[var(--cm-muted)]">
              {jobIds.length === 1
                ? tx(
                    `You currently selected "${selectedJobs[0]?.title}". Pick at least 1 more job from Saved Jobs or AI Recommendations.`,
                    `Bạn đang chọn "${selectedJobs[0]?.title}". Hãy chọn thêm ít nhất 1 việc làm nữa từ Việc đã lưu hoặc Việc làm phù hợp AI.`,
                  )
                : tx(
                    "Pick 2 to 3 jobs from your Saved Jobs or AI Job Recommendations to unlock side-by-side comparison and AI priority ranking.",
                    "Chọn 2–3 việc làm từ mục Việc đã lưu hoặc Việc làm phù hợp AI để xem bảng so sánh chi tiết và xếp hạng ưu tiên từ AI.",
                  )}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="primary"
              onClick={() => goTo("recommendations")}
            >
              <Sparkle size={15} weight="duotone" aria-hidden="true" />
              {tx("Browse AI Recommendations", "Xem gợi ý việc làm AI")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => goTo("saved-jobs")}
            >
              <BookmarkSimple size={15} weight="duotone" aria-hidden="true" />
              {tx("Open Saved Jobs", "Mở việc làm đã lưu")}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {error && (
            <Card
              role="alert"
              className="border-red-200 bg-red-50/80 text-sm font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              {error}
            </Card>
          )}

          {loading && !data && (
            <Card className="flex items-center justify-center gap-3 py-12 text-sm text-[var(--cm-muted)]">
              <CircleNotch
                size={20}
                weight="bold"
                className="animate-spin text-[var(--cm-accent)]"
                aria-hidden="true"
              />
              {tx(
                "Calculating match scores and loading job details…",
                "Đang tính điểm phù hợp và tải thông tin công việc…",
              )}
            </Card>
          )}

          {data && (
            <>
              {(data.profileStatus !== "READY" || !data.hasCareerGoal) && (
                <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50/70 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                  <div className="flex items-start gap-2.5">
                    <WarningCircle
                      size={18}
                      weight="duotone"
                      className="mt-0.5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <p>
                      {data.profileStatus !== "READY"
                        ? tx(
                            "Add confirmed skills to your profile to calculate match scores and skill gaps across these jobs.",
                            "Bổ sung kỹ năng vào hồ sơ của bạn để tính điểm phù hợp và kỹ năng còn thiếu cho các công việc này.",
                          )
                        : tx(
                            "Add a Career Goal in your profile so AI can tailor pros, cons, and priority ranking to your long-term path.",
                            "Bổ sung Mục tiêu nghề nghiệp trong hồ sơ để AI đánh giá ưu/nhược điểm sát định hướng của bạn hơn.",
                          )}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => goTo("profile")}
                  >
                    {tx("Update profile", "Cập nhật hồ sơ")}
                  </Button>
                </Card>
              )}

              {/* AI Comparison Advisor Banner */}
              <Card className="space-y-4 border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-[var(--cm-surface)] to-emerald-50/50 dark:border-indigo-900/60 dark:from-indigo-950/30 dark:via-[var(--cm-surface)] dark:to-emerald-950/20">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-indigo-800 dark:text-indigo-200">
                      <Sparkle size={18} weight="duotone" aria-hidden="true" />
                      <span>
                        {tx(
                          "AI Career Advisor — Priority & Trade-off Analysis",
                          "Trợ lý AI — Xếp hạng ưu tiên & Phân tích ưu/nhược điểm",
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--cm-muted)]">
                      {tx(
                        "Advisory only: AI summarizes pros/cons aligned with your career goal; you always make the final decision.",
                        "Chỉ mang tính tham khảo: AI tổng hợp ưu/nhược điểm theo mục tiêu nghề nghiệp; quyết định ứng tuyển luôn thuộc về bạn.",
                      )}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="ai"
                    disabled={adviceLoading}
                    onClick={() => void handleRunAiComparison()}
                  >
                    {adviceLoading ? (
                      <>
                        <CircleNotch
                          size={16}
                          weight="bold"
                          className="animate-spin"
                          aria-hidden="true"
                        />
                        {tx("Analyzing jobs…", "Đang phân tích bằng AI…")}
                      </>
                    ) : (
                      <>
                        <Sparkle size={16} weight="duotone" aria-hidden="true" />
                        {advice
                          ? tx("Re-run AI Comparison", "Phân tích lại bằng AI")
                          : tx(
                              "Analyze & Rank with AI",
                              "Phân tích & xếp hạng bằng AI",
                            )}
                      </>
                    )}
                  </Button>
                </div>

                {aiStatus?.requiresExternalConsent && (
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)]/80 px-3.5 py-2.5 text-xs text-[var(--cm-ink)]">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(event) =>
                        handleConsentChange(event.target.checked)
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                    <ShieldCheck
                      size={16}
                      weight="duotone"
                      className="shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>
                      {tx(
                        `Allow external AI comparison (${aiStatus.provider}) using my minimized profile & selected jobs.`,
                        `Cho phép xử lý AI bên ngoài (${aiStatus.provider}) trên hồ sơ đã ẩn thông tin liên hệ và các việc làm đã chọn.`,
                      )}
                    </span>
                  </label>
                )}

                {adviceError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    {adviceError}
                  </p>
                )}

                {advice && (
                  <div
                    aria-label={tx(
                      "AI job comparison results",
                      "Kết quả so sánh việc làm bằng AI",
                    )}
                    className="space-y-4 border-t border-[var(--cm-border)] pt-4"
                  >
                    <p className="text-sm leading-6 text-[var(--cm-ink)]">
                      {advice.summary}
                    </p>

                    <div className="space-y-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-200">
                        <Trophy size={15} weight="duotone" aria-hidden="true" />
                        {tx(
                          "Suggested application priority",
                          "Thứ tự ưu tiên ứng tuyển đề xuất",
                        )}
                      </h3>
                      <ol className="grid gap-2.5 md:grid-cols-3">
                        {advice.recommendedOrder.map((item) => {
                          const job = jobsById.get(item.jobId);
                          return (
                            <li
                              key={item.jobId}
                              className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-3 text-xs shadow-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center rounded-md bg-indigo-100 px-2 py-0.5 font-extrabold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
                                  #{item.rank}
                                </span>
                                <span className="truncate font-bold text-[var(--cm-ink)]">
                                  {job?.title ?? item.jobId}
                                </span>
                              </div>
                              <p className="mt-2 leading-5 text-[var(--cm-muted)]">
                                {item.reason}
                              </p>
                            </li>
                          );
                        })}
                      </ol>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                      <Lightbulb
                        size={16}
                        weight="duotone"
                        className="mt-0.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <p>
                        <strong className="font-bold">
                          {tx("Next step tip:", "Gợi ý bước tiếp theo:")}
                        </strong>{" "}
                        {advice.decisionTip}
                      </p>
                    </div>
                  </div>
                )}
              </Card>

              {/* Side-by-side Job Comparison Grid */}
              <div className={`grid gap-5 ${gridColsClass}`}>
                {data.jobs.map((job) => {
                  const aiItem = analysisByJobId.get(job.id);
                  const aiRank = rankByJobId.get(job.id);
                  const jobHref = jobSearchUrl(
                    true,
                    { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
                    job.id,
                  );

                  return (
                    <Card
                      key={job.id}
                      as="article"
                      className="flex min-w-0 flex-col gap-4"
                    >
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <CompanyAvatar
                            name={job.company.name}
                            logoUrl={job.company.logoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <a
                              href={companyProfileUrl(job.company.id, true)}
                              className="block truncate text-xs font-bold text-[var(--cm-accent)] hover:underline"
                            >
                              {job.company.name}
                            </a>
                            <h2 className="mt-0.5 text-lg font-extrabold leading-snug text-[var(--cm-ink)]">
                              <a
                                href={jobHref}
                                className="transition hover:text-[var(--cm-accent)]"
                              >
                                {job.title}
                              </a>
                            </h2>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {aiRank && (
                            <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-extrabold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
                              #{aiRank.rank}
                            </span>
                          )}
                          {compare && (
                            <button
                              type="button"
                              aria-label={tx(
                                `Remove ${job.title} from comparison`,
                                `Gỡ ${job.title} khỏi bảng so sánh`,
                              )}
                              onClick={() => compare.removeJob(job.id)}
                              className="rounded-lg p-1 text-[var(--cm-muted)] transition hover:bg-[var(--cm-bg)] hover:text-[var(--cm-ink)]"
                            >
                              <X size={16} weight="bold" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Match Score */}
                      <div className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)]/60 p-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-[var(--cm-muted)]">
                          <span>{tx("Match score", "Điểm phù hợp")}</span>
                          <span className="text-base font-extrabold text-[var(--cm-ink)]">
                            {job.match?.score !== null &&
                            job.match?.score !== undefined
                              ? `${Math.round(job.match.score)}%`
                              : tx("N/A", "Chưa có")}
                          </span>
                        </div>
                        {job.match && job.match.score !== null && (
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--cm-border)]">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{
                                width: `${Math.min(100, Math.max(0, job.match.score))}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Structured Job Facts */}
                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="font-semibold text-[var(--cm-muted)]">
                            {tx("Salary", "Mức lương")}
                          </dt>
                          <dd className="mt-0.5 font-bold text-[var(--cm-ink)]">
                            {job.salary || tx("Negotiable", "Thỏa thuận")}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[var(--cm-muted)]">
                            {tx("Work mode", "Hình thức")}
                          </dt>
                          <dd className="mt-0.5 font-bold text-[var(--cm-ink)]">
                            {formatWorkMode(job.workMode, tx)}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[var(--cm-muted)]">
                            {tx("Employment type", "Loại hình")}
                          </dt>
                          <dd className="mt-0.5 font-medium text-[var(--cm-ink)]">
                            {job.employmentType ||
                              tx("Not specified", "Chưa công bố")}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[var(--cm-muted)]">
                            {tx("Experience", "Kinh nghiệm")}
                          </dt>
                          <dd className="mt-0.5 font-medium text-[var(--cm-ink)]">
                            {job.experienceLevel ||
                              tx("Not specified", "Chưa công bố")}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="font-semibold text-[var(--cm-muted)]">
                            {tx("Location", "Địa điểm")}
                          </dt>
                          <dd className="mt-0.5 flex items-center gap-1 font-medium text-[var(--cm-ink)]">
                            <MapPin
                              size={13}
                              weight="duotone"
                              className="shrink-0 text-[var(--cm-muted)]"
                              aria-hidden="true"
                            />
                            <span>
                              {job.location ||
                                tx("Not specified", "Chưa rõ địa điểm")}
                            </span>
                          </dd>
                        </div>
                      </dl>

                      {/* Matched / Missing Skills */}
                      <div className="space-y-2.5 border-t border-[var(--cm-border)] pt-3 text-xs">
                        <div>
                          <p className="font-semibold uppercase tracking-wider text-[var(--cm-muted)]">
                            {tx("Matched skills", "Kỹ năng khớp")}
                          </p>
                          {job.match?.matchedSkills.length ? (
                            <ul className="mt-1.5 flex flex-wrap gap-1.5">
                              {job.match.matchedSkills.map((skill) => (
                                <li
                                  key={skill}
                                  className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                                >
                                  {skill}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-[var(--cm-muted)]">
                              {tx("None detected yet", "Chưa có kỹ năng khớp")}
                            </p>
                          )}
                        </div>

                        <div>
                          <p className="font-semibold uppercase tracking-wider text-[var(--cm-muted)]">
                            {tx("Missing skills", "Kỹ năng còn thiếu")}
                          </p>
                          {job.match?.missingSkills.length ? (
                            <ul className="mt-1.5 flex flex-wrap gap-1.5">
                              {job.match.missingSkills.map((skill) => (
                                <li
                                  key={skill}
                                  className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200"
                                >
                                  {skill}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-[var(--cm-muted)]">
                              {job.match
                                ? tx(
                                    "No missing required skills",
                                    "Đáp ứng đủ kỹ năng yêu cầu",
                                  )
                                : tx("N/A", "Chưa có")}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Requirements & Benefits */}
                      {(job.requirements || job.benefits) && (
                        <div className="space-y-2 border-t border-[var(--cm-border)] pt-3 text-xs">
                          {job.requirements && (
                            <div>
                              <p className="font-semibold text-[var(--cm-muted)]">
                                {tx("Key requirements", "Yêu cầu chính")}
                              </p>
                              <p className="mt-0.5 line-clamp-3 leading-5 text-[var(--cm-ink)]">
                                {job.requirements}
                              </p>
                            </div>
                          )}
                          {job.benefits && (
                            <div>
                              <p className="font-semibold text-[var(--cm-muted)]">
                                {tx("Benefits", "Quyền lợi")}
                              </p>
                              <p className="mt-0.5 line-clamp-3 leading-5 text-[var(--cm-ink)]">
                                {job.benefits}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Per-job AI Pros/Cons & Career Goal Alignment */}
                      {aiItem && (
                        <section className="space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/20">
                          <div>
                            <p className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle
                                size={14}
                                weight="duotone"
                                aria-hidden="true"
                              />
                              {tx("Pros", "Ưu điểm")}
                            </p>
                            <ul className="mt-1 space-y-1 text-[var(--cm-ink)]">
                              {aiItem.pros.map((pro, idx) => (
                                <li key={idx}>• {pro}</li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <p className="flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                              <Target
                                size={14}
                                weight="duotone"
                                aria-hidden="true"
                              />
                              {tx("Cons / Risks", "Nhược điểm / Cần lưu ý")}
                            </p>
                            <ul className="mt-1 space-y-1 text-[var(--cm-ink)]">
                              {aiItem.cons.map((con, idx) => (
                                <li key={idx}>• {con}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="border-t border-indigo-200/60 pt-2 dark:border-indigo-900/50">
                            <p className="font-bold text-indigo-800 dark:text-indigo-200">
                              {tx(
                                "Career goal fit",
                                "Độ phù hợp mục tiêu nghề nghiệp",
                              )}
                            </p>
                            <p className="mt-0.5 leading-5 text-[var(--cm-muted)]">
                              {aiItem.careerGoalAlignment}
                            </p>
                          </div>
                        </section>
                      )}

                      {/* Actions */}
                      <div className="mt-auto space-y-2.5 border-t border-[var(--cm-border)] pt-3">
                        <a className="action-link text-xs" href={jobHref}>
                          {tx("View full job details", "Xem chi tiết tin tuyển dụng")}{" "}
                          <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                        </a>
                        <StudentJobApplicationAction
                          jobId={job.id}
                          jobTitle={job.title}
                        />
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
